import { Suspense, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronRight, Eye, PencilLine, SearchX } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDelete } from '@/components/ConfirmDelete';
import { SearchField } from '@/components/SearchField';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ArticleBody, berlinTime, api, text, langs, useResource, useAction } from './Studio';
import { MediaPicker, assetUrl } from './MediaLibrary';
import { posts } from './blog';
import { cover, LivePost } from './LiveBlog';
import { postInput, type Article } from './domain/posts-contract';
import { localDateTime, utcDateTime } from './studio-time';
import type { Language } from './landing-content';
import './post-editor.css';

const blank: Article = {
  id: '',
  slug: '',
  title: {},
  excerpt: {},
  body: {},
  seo_title: {},
  seo_description: {},
  cover_media_id: null,
  published_at: null,
  status: 'draft',
};
const originals = posts.map((a) => ({
  ...blank,
  slug: a.slug,
  title: { de: a.title },
  excerpt: { de: a.description },
  seo_title: { de: a.seoTitle },
  body: { de: a.markdown },
}));
function slugify(title: string) {
  return title
    .toLowerCase()
    .replaceAll('đ', 'd')
    .replaceAll('ß', 'ss')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 120)
    .replace(/^-|-$/g, '');
}
function scheduled(p: Article) {
  return !!p.published_at && Date.parse(p.published_at) > Date.now();
}
function status(p: Article) {
  if (!p.id) return 'Bài gốc';
  return p.status === 'draft' ? 'Bản nháp' : scheduled(p) ? 'Hẹn giờ' : 'Đã đăng';
}
function LanguagePicker({ value, change }: { value: Language; change: (lang: Language) => void }) {
  return (
    <ToggleGroup
      type="single"
      className="post-languages"
      aria-label="Ngôn ngữ bài viết"
      value={value}
      onValueChange={(l) => {
        if (l) change(l as Language);
      }}
    >
      {langs.map((l) => (
        <ToggleGroupItem key={l} value={l}>
          {l.toUpperCase()}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
export function PostEditor({ preview }: { preview: boolean }) {
  const { data, set, refresh, loading, error } = useResource<Article[]>('admin-posts', preview, []);
  const { busy, run } = useAction();
  const [query, search] = useState('');
  const [p, edit] = useState<Article>();
  const [lang, language] = useState<Language>('de');
  const [reading, read] = useState<Language>();
  const [autoSlug, generate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [dirty, mark] = useState(false);
  const [discard, confirmDiscard] = useState(false);
  function open(article: Article) {
    edit(article);
    language(langs.find((l) => article.title[l]) ?? 'de');
    generate(!article.slug);
    setCreating(article === blank);
    mark(false);
    window.scrollTo(0, 0);
  }
  function change(patch: Partial<Article>) {
    mark(true);
    edit((current) => current && { ...current, ...patch });
  }
  function field(key: 'title' | 'excerpt' | 'body' | 'seo_title' | 'seo_description', value: string) {
    mark(true);
    edit((current) => {
      if (!current) return;
      const next = { ...current, [key]: { ...current[key], [lang]: value } };
      if (key === 'title' && autoSlug) next.slug = slugify(text(next.title, 'de'));
      return next;
    });
  }
  function save(status: Article['status']) {
    if (!p) return;
    void run(
      async () => {
        if (!text(p.title).trim()) throw Error('Nhập tiêu đề bài viết.');
        if (creating && originals.some((a) => a.slug === p.slug))
          throw Error('Đường dẫn trùng bài gốc. Chọn bài gốc trong danh sách để sửa.');
        const result = postInput.safeParse({ ...p, status });
        if (!result.success) {
          const issue = result.error.issues[0];
          if (issue.path[0] === 'slug') throw Error('Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch nối.');
          if (issue.path[0] === 'title') throw Error('Nhập tiêu đề bài viết.');
          if (issue.code === 'too_big') throw Error('Nội dung vượt giới hạn ký tự.');
          throw Error('Nhập nội dung trước khi xuất bản.');
        }
        if (data.some((a) => a.id !== p.id && a.slug === p.slug)) throw Error('Đường dẫn đã có bài viết khác.');
        if (preview)
          set([{ ...result.data, id: p.id || crypto.randomUUID() }, ...data.filter((a) => a.id !== p.id)]);
        else {
          await api('admin-posts' + (p.id ? '&id=' + p.id : ''), p.id ? 'PATCH' : 'POST', result.data);
          refresh();
        }
        edit(undefined);
        search('');
      },
      preview ? 'Đã cập nhật bản xem thử' : 'Đã lưu bài viết',
    );
  }
  if (!p) {
    const term = query.trim().toLowerCase();
    const normalized = slugify(term);
    const list = [...data, ...originals.filter((a) => !data.some((row) => row.slug === a.slug))].filter((a) =>
      [a.slug, ...Object.values(a.title)].some(
        (t) => t && (t.toLowerCase().includes(term) || (normalized && slugify(t).includes(normalized))),
      ),
    );
    return (
      <section className="studio post-studio">
        <div className="studio-row">
          <h1>Blog</h1>
          <div className="tools post-find">
            <SearchField placeholder="Tìm bài viết" value={query} onChange={(e) => search(e.target.value)} />
            <Button onClick={() => open(blank)} disabled={loading || error}>
              <PencilLine />
              Viết bài
            </Button>
          </div>
        </div>
        {loading ? (
          <p>Đang tải bài viết…</p>
        ) : error ? (
          <Button variant="outline" onClick={refresh}>
            Tải lại bài viết
          </Button>
        ) : (
          <Card className="post-list">
            {list.map((a) => (
              <Button className="post-row" variant="ghost" key={a.slug} onClick={() => open(a)}>
                <img loading="lazy" src={cover(a, assetUrl)} alt="" />
                <span>
                  <strong>{text(a.title)}</strong>
                  <small>{a.published_at ? berlinTime(a.published_at) : '/blog/' + a.slug + '/'}</small>
                </span>
                <Badge variant={a.id ? 'secondary' : 'outline'}>{status(a)}</Badge>
                <ChevronRight />
              </Button>
            ))}
            {!list.length && (
              <div className="post-no-results">
                <SearchX />
                Không có bài phù hợp.
              </div>
            )}
          </Card>
        )}
      </section>
    );
  }
  return (
    <section className="studio post-studio">
      <div className="studio-row">
        <div className="tools">
          <Button
            variant="outline"
            size="icon"
            aria-label="Danh sách bài viết"
            disabled={busy}
            onClick={() => (dirty ? confirmDiscard(true) : edit(undefined))}
          >
            <ArrowLeft />
          </Button>
          <h1>{creating ? 'Viết bài' : 'Sửa bài viết'}</h1>
        </div>
        <div className="tools">
          <Button variant="outline" onClick={() => read(lang)}>
            <Eye />
            Xem trước
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => save('draft')}>
            {p.status === 'published' ? 'Chuyển về nháp' : 'Lưu nháp'}
          </Button>
          <Button disabled={busy} onClick={() => save('published')}>
            {scheduled(p) ? 'Hẹn giờ' : p.status === 'published' ? 'Cập nhật' : 'Xuất bản'}
          </Button>
        </div>
      </div>
      <div className="post-layout">
        <Card className="panel post-draft">
          <div className="studio-row">
            <h2>Bài viết</h2>
            <LanguagePicker value={lang} change={language} />
          </div>
          <Textarea
            className="post-title"
            rows={1}
            placeholder="Tiêu đề bài viết"
            aria-label={'Tiêu đề ' + lang}
            value={p.title[lang] || ''}
            onChange={(e) => field('title', e.target.value)}
          />
          <Textarea
            className="post-lead"
            rows={2}
            placeholder="Mô tả ngắn cho danh sách blog"
            aria-label={'Mô tả ngắn ' + lang}
            value={p.excerpt[lang] || ''}
            onChange={(e) => field('excerpt', e.target.value)}
          />
          <Suspense fallback={<p>Đang tải trình soạn thảo…</p>}>
            <ArticleBody
              key={lang}
              label={'Nội dung ' + lang}
              value={p.body[lang] || ''}
              onChange={(body) => field('body', body)}
              title={p.title[lang]}
              onTitle={(title) => field('title', title)}
            />
          </Suspense>
          <small>Dán từ Claude hoặc Word. Bài viết sẽ dùng phông chữ của website.</small>
        </Card>
        <aside className="post-options">
          <Card className="panel">
            <h2>Ảnh bìa</h2>
            <img className="post-cover" alt="Ảnh bìa bài viết" src={cover(p, assetUrl)} />
            <div className="tools">
              <MediaPicker preview={preview} onPick={(a) => change({ cover_media_id: a.id })} />
              {p.cover_media_id && (
                <Button variant="ghost" onClick={() => change({ cover_media_id: null })}>
                  Bỏ ảnh
                </Button>
              )}
            </div>
          </Card>
          <Card className="panel">
            <h2>Đăng bài</h2>
            <Label>
              Đường dẫn /blog/
              <Input
                value={p.slug}
                disabled={!!p.id}
                placeholder="ten-bai-viet"
                onChange={(e) => {
                  generate(false);
                  change({ slug: e.target.value });
                }}
              />
            </Label>
            <Label>
              Giờ đăng tại Berlin
              <Input
                type="datetime-local"
                value={localDateTime(p.published_at)}
                onChange={(e) => {
                  const value = utcDateTime(e.target.value);
                  if (e.target.value && !value)
                    return toast.error('Giờ này không tồn tại tại Berlin. Chọn giờ khác.');
                  change({ published_at: value });
                }}
              />
            </Label>
            <small>Để trống nếu đăng ngay.</small>
            <Collapsible>
              <CollapsibleTrigger asChild>
                <Button variant="outline" className="w-full justify-between">
                  SEO · {lang.toUpperCase()}
                  <ChevronDown />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="grid gap-3 pt-4">
                <Label>
                  Tiêu đề SEO
                  <Input value={p.seo_title[lang] || ''} onChange={(e) => field('seo_title', e.target.value)} />
                </Label>
                <Label>
                  Mô tả SEO
                  <Textarea
                    value={p.seo_description[lang] || ''}
                    onChange={(e) => field('seo_description', e.target.value)}
                  />
                </Label>
              </CollapsibleContent>
            </Collapsible>
            {p.id && (
              <ConfirmDelete
                title="Xóa phiên bản này?"
                description="Nếu có bài gốc, bài gốc sẽ hiển thị lại."
                onConfirm={() =>
                  void run(async () => {
                    if (preview) set(data.filter((a) => a.id !== p.id));
                    else {
                      await api('admin-posts&id=' + p.id, 'DELETE');
                      refresh();
                    }
                    edit(undefined);
                  }, 'Đã xóa bài')
                }
              >
                <Button variant="destructive" disabled={busy}>
                  Xóa bài
                </Button>
              </ConfirmDelete>
            )}
          </Card>
        </aside>
      </div>
      <Dialog open={discard} onOpenChange={confirmDiscard}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Bỏ thay đổi chưa lưu?</DialogTitle>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => confirmDiscard(false)}>
              Viết tiếp
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                confirmDiscard(false);
                edit(undefined);
              }}
            >
              Bỏ thay đổi
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!reading}
        onOpenChange={(open) => {
          if (!open) read(undefined);
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          className="post-preview gap-0 overflow-hidden p-0 sm:max-w-4xl"
        >
          <div className="studio-row border-b py-3 pl-4 pr-12">
            <DialogTitle>Xem trước</DialogTitle>
            {reading && <LanguagePicker value={reading} change={read} />}
          </div>
          <div
            className="post-scroll"
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('a')) e.preventDefault();
            }}
          >
            {reading && <LivePost key={reading} p={p} lang={reading} imageUrl={assetUrl} />}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
