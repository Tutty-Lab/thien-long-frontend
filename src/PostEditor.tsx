import { ConfirmDelete } from '@/components/ConfirmDelete';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { useState } from 'react';
import { berlinTime, api, text, Translated, useResource, useAction } from './Studio';
import { MediaPicker, assetUrl } from './MediaLibrary';
import { posts } from './blog';
import { postInput, type Article } from './domain/posts-contract';
import { localDateTime, utcDateTime } from './studio-time';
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
export function PostEditor({ preview }: { preview: boolean }) {
  const { data, set, refresh } = useResource<Article[]>('admin-posts', preview, []);
  const [p, edit] = useState<Article>(),
    { busy, run } = useAction();
  const original = posts.filter((x) => !data.some((a) => a.slug === x.slug));
  function save(status: Article['status']) {
    if (!p) return;
    void run(
      async () => {
        const x = postInput.safeParse({ ...p, status });
        if (!x.success)
          throw Error('Kiểm tra tên bài, đường dẫn và nội dung. Slug dùng chữ thường, số và dấu gạch nối.');
        if (preview) set([{ ...x.data, id: p.id || crypto.randomUUID() }, ...data.filter((a) => a.id !== p.id)]);
        else {
          await api('admin-posts' + (p.id ? '&id=' + p.id : ''), p.id ? 'PATCH' : 'POST', x.data);
          refresh();
        }
        edit(undefined);
      },
      preview ? 'Đã cập nhật bản xem thử' : 'Đã lưu bài viết',
    );
  }
  return (
    <section className="studio">
      <div className="studio-row">
        <h1>Blog</h1>
        <Button className="primary" onClick={() => edit({ ...blank })}>
          + Viết bài
        </Button>
      </div>
      <div className="split">
        <Card className="panel">
          <h2>Bài viết</h2>
          {data.map((a) => (
            <Button variant="outline" key={a.id} className="item" aria-pressed={a.id === p?.id} onClick={() => edit(a)}>
              {text(a.title)}
              <small>
                {a.status === 'draft'
                  ? 'Nháp'
                  : Date.parse(a.published_at || '') > Date.now()
                    ? 'Hẹn giờ'
                    : 'Đã đăng'}
                {a.published_at ? ' · ' + berlinTime(a.published_at) : ''}
              </small>
            </Button>
          ))}
          <small>Chọn bài gốc để tạo phiên bản chỉnh sửa cùng đường dẫn.</small>
          {original.map((a) => (
            <Button variant="outline"
              key={a.slug}
              className="item"
              onClick={() =>
                edit({
                  ...blank,
                  slug: a.slug,
                  title: { de: a.title },
                  excerpt: { de: a.description },
                  seo_title: { de: a.seoTitle },
                  body: { de: a.markdown },
                })
              }
            >
              {a.title}
            </Button>
          ))}
        </Card>
        {p ? (
          <Card className="panel">
            <Translated label="Tiêu đề" value={p.title} change={(title) => edit({ ...p, title })} />
            <Label>
              Đường dẫn /blog/
              <Input value={p.slug} disabled={!!p.id} onChange={(e) => edit({ ...p, slug: e.target.value })} />
            </Label>
            <Translated label="Mô tả ngắn" value={p.excerpt} change={(excerpt) => edit({ ...p, excerpt })} />
            <Translated
              long
              markdown
              label="Nội dung Markdown"
              value={p.body}
              change={(body) => edit({ ...p, body })}
            />
            <div className="tools">
              <MediaPicker preview={preview} onPick={(a) => edit({ ...p, cover_media_id: a.id })} />
              {p.cover_media_id && (
                <Button variant="outline" onClick={() => edit({ ...p, cover_media_id: null })}>
                  <img className="thumb" src={assetUrl(p.cover_media_id)} alt="" />
                  Bỏ ảnh
                </Button>
              )}
            </div>
            <Translated
              label="Tiêu đề SEO"
              value={p.seo_title}
              change={(seo_title) => edit({ ...p, seo_title })}
            />
            <Translated
              label="Mô tả SEO"
              value={p.seo_description}
              change={(seo_description) => edit({ ...p, seo_description })}
            />
            <Label>
              Giờ đăng tại Berlin · bỏ trống để đăng ngay
              <Input
                type="datetime-local"
                value={localDateTime(p.published_at)}
                onChange={(e) => {
                  const value = utcDateTime(e.target.value);
                  if (e.target.value && !value) {
                    toast.error('Giờ này không tồn tại tại Berlin. Chọn giờ khác.');
                    return;
                  }
                  edit({ ...p, published_at: value });
                }}
              />
            </Label>
            <div className="tools">
              {p.id && (
                <ConfirmDelete title="Xóa phiên bản này?" description="Nếu có bài gốc, bài gốc sẽ hiển thị lại." onConfirm={() => void run(async () => {
                        if (preview) set(data.filter((x) => x.id !== p.id));
                        else {
                          await api('admin-posts&id=' + p.id, 'DELETE');
                          refresh();
                        }
                        edit(undefined);
                      }, 'Đã xóa bài')}><Button variant="destructive"
                  className="danger"
                  disabled={busy}
                >
                  Xóa
                </Button></ConfirmDelete>
              )}
              <Button variant="outline" disabled={busy} onClick={() => save('draft')}>
                Lưu nháp
              </Button>
              <Button className="primary" disabled={busy} onClick={() => save('published')}>
                Xuất bản
              </Button>
            </div>
          </Card>
        ) : (
          <div className="panel empty">Chọn một bài để chỉnh sửa hoặc viết bài mới.</div>
        )}
      </div>
    </section>
  );
}
