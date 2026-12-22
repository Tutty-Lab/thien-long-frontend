import {Badge} from '@/components/ui/badge';
import { NativeSelect } from '@/components/ui/native-select';
import { NativeSelectOption } from '@/components/ui/native-select';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import menuData from './data/speisekarte.json';
import { useState } from 'react';
import { ArrowUp, ArrowDown, GripVertical, Trash2 } from 'lucide-react';
import { api, Translated, text, useAction, useResource, langs } from './Studio';
import { MediaPicker, assetUrl } from './MediaLibrary';
import { PublicBlocks } from './PublicBlocks';
import { blockInput, pageInput, slugs, blockTypes, type SitePage, type Block } from './domain/pages-contract';
import type { Language } from './landing-content';
const names = {
  home: 'Trang chủ (landing page)',
  speisekarte: 'Thực đơn',
  kontakt: 'Liên hệ',
  impressum: 'Impressum',
  datenschutz: 'Datenschutz',
};
const labels = {
  hero: 'Ảnh mở đầu',
  richtext: 'Văn bản',
  image: 'Ảnh đơn',
  gallery: 'Bộ ảnh',
  cards: 'Thẻ nội dung',
  cta: 'Kêu gọi hành động',
  map: 'Chỉ đường',
  hours: 'Giờ mở cửa',
  menu_preview: 'Thực đơn',
  spacer: 'Khoảng cách',
};
const samples: Record<string, SitePage> = {};
export function PageEditor({ preview }: { preview: boolean }) {
  const [slug, select] = useState<string>('home');
  return (
    <section className="studio">
      <div className="studio-row">
        <div>
          <h1>Nội dung trang</h1>
          <small>Chỉnh từng phần của trang chủ, thực đơn, liên hệ và các trang pháp lý.</small>
        </div>
        <NativeSelect aria-label="Chọn trang" value={slug} onChange={(e) => select(e.target.value)}>
          {slugs.options.map((s) => (
            <NativeSelectOption key={s} value={s}>
              {names[s]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <Editor key={slug} preview={preview} slug={slug} />
    </section>
  );
}
function Editor({ preview, slug }: { preview: boolean; slug: string }) {
  const {
    data: p,
    set,
    loading,
    error,
    refresh,
  } = useResource<SitePage>(
    'admin-pages&slug=' + slug,
    preview,
    samples[slug] ?? { slug, title: {}, seo_title: {}, seo_description: {}, status: 'draft', blocks: [] },
  );
  const [selected, select] = useState(''),
    [view, show] = useState(false),
    [lang, language] = useState<Language>('vi');
  const { busy, run } = useAction();
  const b = p.blocks.find((x) => x.id === selected);
  const change = (patch: Partial<Block>) =>
    set({ ...p, blocks: p.blocks.map((x) => (x === b ? { ...x, ...patch } : x)) });
  const data = (patch: Partial<Block['data']>) => b && change({ data: { ...b.data, ...patch } });
  const card = (index: number, patch: Partial<Block['data']['items'][number]>) =>
    b && data({ items: b.data.items.map((v, i) => (i === index ? { ...v, ...patch } : v)) });
  const move = (from: number, to: number) => {
    if (from < 0 || to < 0 || to >= p.blocks.length) return;
    const blocks = [...p.blocks];
    blocks.splice(to, 0, ...blocks.splice(from, 1));
    set({ ...p, blocks });
  };
  const save = (status: SitePage['status']) =>
    run(
      async () => {
        const value = { ...p, status, blocks: p.blocks.map((x, sort) => ({ ...x, sort })) };
        if (!pageInput.safeParse(value).success)
          throw Error('Kiểm tra nội dung, kích thước và liên kết HTTPS hoặc đường dẫn nội bộ.');
        if (preview) {
          samples[slug] = value;
          set(value);
        } else set(await api<SitePage>('admin-page&slug=' + slug, 'PUT', value));
      },
      preview ? 'Đã cập nhật bản xem thử' : status === 'draft' ? 'Đã lưu nháp' : 'Đã xuất bản',
    );
  if (error) return <Button variant="outline" onClick={refresh}>Tải lại nội dung trang</Button>;
  if (loading) return <p>Đang tải…</p>;
  return (
    <>
      <div className="studio-row">
        <Badge variant="secondary" className="whitespace-normal">{p.status === 'draft' ? 'Bản nháp' : 'Đã xuất bản'}</Badge>
        <div className="tools">
          <Button variant="outline" onClick={() => show(!view)}>{view ? 'Chỉnh sửa' : 'Xem trước'}</Button>
          {!preview && (
            <Button asChild variant="outline"><a
              href={(slug === 'home' ? '/' : '/' + slug + '/') + '?preview=1'}
              target="_blank"
              rel="noopener noreferrer"
            >
              Xem bản đã lưu
            </a></Button>
          )}
          <Button variant="outline" disabled={busy} onClick={() => save('draft')}>
            Lưu nháp
          </Button>
          <Button disabled={busy} className="primary" onClick={() => save('published')}>
            Xuất bản
          </Button>
        </div>
      </div>
      {view ? (
        <Card className="panel">
          <div className="tools">
            {langs.map((l) => (
              <Button variant="outline" key={l} aria-pressed={lang === l} onClick={() => language(l)}>
                {l.toUpperCase()}
              </Button>
            ))}
          </div>
          <PublicBlocks page={p} language={lang} url={assetUrl} />
        </Card>
      ) : (
        <>
          <Card className="panel">
            <div className="fields">
              <Translated label="Tên trang" value={p.title} change={(title) => set({ ...p, title })} />
              <Translated
                label="Tiêu đề SEO"
                value={p.seo_title}
                change={(seo_title) => set({ ...p, seo_title })}
              />
              <Translated
                label="Mô tả SEO"
                value={p.seo_description}
                change={(seo_description) => set({ ...p, seo_description })}
              />
            </div>
            <small>
              {slug === 'speisekarte'
                ? 'Các khối thay phần mở đầu, danh sách món được giữ nguyên.'
                : 'Khi xuất bản, các khối hiển thị sẽ thay nội dung mặc định của trang.'}{' '}
              Không có khối hiển thị sẽ dùng lại trang gốc.
            </small>
          </Card>
          <div className="split">
            <Card className="panel">
              <h2>Khối nội dung</h2>
              {p.blocks.map((x, i) => (
                <div
                  className="stack"
                  key={x.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', x.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    move(
                      p.blocks.findIndex((y) => y.id === e.dataTransfer.getData('text/plain')),
                      i,
                    );
                  }}
                >
                  <Button variant="outline" className="item" aria-pressed={x === b} onClick={() => select(x.id)}>
                    <GripVertical size={16} />
                    {i + 1}. {text(x.data.heading) || labels[x.type]}
                    {!x.visible ? ' · Ẩn' : ''}
                  </Button>
                  {x === b && (
                    <div className="tools">
                      <Button variant="outline" aria-label="Lên" onClick={() => move(i, i - 1)}>
                        <ArrowUp size={15} />
                      </Button>
                      <Button variant="outline" aria-label="Xuống" onClick={() => move(i, i + 1)}>
                        <ArrowDown size={15} />
                      </Button>
                      <Button variant="outline"
                        aria-label="Xóa khối"
                        onClick={() => {
                          set({ ...p, blocks: p.blocks.filter((v) => v !== x) });
                          select('');
                        }}
                      >
                        <Trash2 size={15} />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
              <NativeSelect
                value=""
                aria-label="Thêm khối"
                onChange={(e) => {
                  const v = blockInput.parse({
                    id: crypto.randomUUID(),
                    type: e.target.value,
                    sort: p.blocks.length,
                    visible: true,
                    data: {},
                  });
                  set({ ...p, blocks: [...p.blocks, v] });
                  select(v.id);
                }}
              >
                <NativeSelectOption disabled value="">
                  + Thêm khối
                </NativeSelectOption>
                {blockTypes.options.map((t) => (
                  <NativeSelectOption key={t} value={t}>
                    {labels[t]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Card>
            {b ? (
              <Card className="panel" key={b.id}>
                <div className="studio-row">
                  <h2>{labels[b.type]}</h2>
                  <Label className="check">
                    <Checkbox
                      checked={b.visible}
                      onCheckedChange={checked => change({ visible: (checked === true) })}
                    />
                    Hiển thị
                  </Label>
                </div>
                {b.type === 'spacer' ? (
                  <Label>
                    Chiều cao (px)
                    <Input type="number" value={b.data.size} onChange={(e) => data({ size: +e.target.value })} />
                  </Label>
                ) : (
                  <>
                    <Translated label="Tiêu đề" value={b.data.heading} change={(heading) => data({ heading })} />
                    <Translated
                      markdown={b.type === 'richtext'}
                      label={b.type === 'cards' ? 'Mỗi thẻ một dòng' : 'Nội dung'}
                      long
                      value={b.data.body}
                      change={(body) => data({ body })}
                    />
                    {b.type === 'menu_preview' && (
                      <div className="fields">
                        <Label>
                          Danh mục
                          <NativeSelect
                            value={b.data.categorySlug}
                            onChange={(e) => data({ categorySlug: e.target.value })}
                          >
                            <NativeSelectOption value="">Món nổi bật</NativeSelectOption>
                            {menuData.categories.map((v) => (
                              <NativeSelectOption key={v.id} value={v.id}>
                                {v.title.vi}
                              </NativeSelectOption>
                            ))}
                          </NativeSelect>
                        </Label>
                        <Label>
                          Số món tối đa
                          <Input
                            type="number"
                            min={1}
                            max={12}
                            value={b.data.limit}
                            onChange={(e) => data({ limit: Number(e.target.value) })}
                          />
                        </Label>
                      </div>
                    )}
                    {b.type === 'map' && (
                      <Label>
                        Địa chỉ chỉ đường
                        <Input value={b.data.query} onChange={(e) => data({ query: e.target.value })} />
                      </Label>
                    )}
                    {b.type === 'cards' && (
                      <>
                        {b.data.items.map((item, i) => (
                          <Card className="panel" key={i}>
                            <Translated
                              label={'Thẻ ' + (i + 1)}
                              value={item.title}
                              change={(title) => card(i, { title })}
                            />
                            <Translated label="Mô tả" value={item.text} change={(text) => card(i, { text })} />
                            <Label>
                              Liên kết
                              <Input value={item.href} onChange={(e) => card(i, { href: e.target.value })} />
                            </Label>
                            <div className="tools">
                              <MediaPicker preview={preview} onPick={(m) => card(i, { mediaId: m.id })} />
                              {item.mediaId && (
                                <Button variant="outline" onClick={() => card(i, { mediaId: null })}>
                                  <img className="thumb" src={assetUrl(item.mediaId)} alt="" />
                                  Bỏ ảnh
                                </Button>
                              )}
                              <Button variant="destructive"
                                className="danger"
                                onClick={() => data({ items: b.data.items.filter((v) => v !== item) })}
                              >
                                Xóa thẻ
                              </Button>
                            </div>
                          </Card>
                        ))}
                        <Button variant="outline"
                          disabled={b.data.items.length >= 12}
                          onClick={() =>
                            data({ items: [...b.data.items, { title: {}, text: {}, href: '', mediaId: null }] })
                          }
                        >
                          + Thêm thẻ
                        </Button>
                      </>
                    )}
                    {['hero', 'image', 'gallery', 'cards'].includes(b.type) && (
                      <div className="tools">
                        {b.data.images.map((id) => (
                          <Button variant="outline"
                            key={id}
                            aria-label="Bỏ ảnh"
                            onClick={() => data({ images: b.data.images.filter((x) => x !== id) })}
                          >
                            <img className="thumb" src={assetUrl(id)} alt="" />×
                          </Button>
                        ))}
                        <MediaPicker
                          preview={preview}
                          onPick={({ id }) =>
                            data({ images: b.type === 'gallery' ? [...new Set([...b.data.images, id])] : [id] })
                          }
                        />
                      </div>
                    )}
                    {['hero', 'cta', 'richtext'].includes(b.type) && (
                      <>
                        <Translated label="Nút" value={b.data.label} change={(label) => data({ label })} />
                        <Label>
                          Liên kết
                          <Input
                            value={b.data.href}
                            placeholder="/online-bestellen/"
                            onChange={(e) => data({ href: e.target.value })}
                          />
                        </Label>
                      </>
                    )}
                  </>
                )}
              </Card>
            ) : (
              <div className="panel empty">Chọn hoặc thêm một khối để chỉnh sửa.</div>
            )}
          </div>
        </>
      )}
    </>
  );
}
