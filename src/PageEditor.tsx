import menuData from './data/speisekarte.json';
import { useState } from 'react';
import { ArrowUp, ArrowDown, GripVertical, Trash2 } from 'lucide-react';
import { api, Translated, text, useAction, useResource, langs } from './Studio';
import { MediaPicker, assetUrl } from './MediaLibrary';
import { PublicBlocks } from './PublicBlocks';
import { blockInput, pageInput, slugs, blockTypes, type SitePage, type Block } from './domain/pages-contract';
import type { Language } from './landing-content';
const names = {
  home: 'Trang chủ',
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
        <h1>Trang web</h1>
        <select aria-label="Chọn trang" value={slug} onChange={(e) => select(e.target.value)}>
          {slugs.options.map((s) => (
            <option key={s} value={s}>
              {names[s]}
            </option>
          ))}
        </select>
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
  if (error) return <button onClick={refresh}>Tải lại nội dung trang</button>;
  if (loading) return <p>Đang tải…</p>;
  return (
    <>
      <div className="studio-row">
        <span className="pill">{p.status === 'draft' ? 'Bản nháp' : 'Đã xuất bản'}</span>
        <div className="tools">
          <button onClick={() => show(!view)}>{view ? 'Chỉnh sửa' : 'Xem trước'}</button>
          {!preview && (
            <a
              className="btn"
              href={(slug === 'home' ? '/' : '/' + slug + '/') + '?preview=1'}
              target="_blank"
              rel="noopener noreferrer"
            >
              Xem bản đã lưu
            </a>
          )}
          <button disabled={busy} onClick={() => save('draft')}>
            Lưu nháp
          </button>
          <button disabled={busy} className="primary" onClick={() => save('published')}>
            Xuất bản
          </button>
        </div>
      </div>
      {view ? (
        <div className="panel">
          <div className="tools">
            {langs.map((l) => (
              <button key={l} aria-pressed={lang === l} onClick={() => language(l)}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          <PublicBlocks page={p} language={lang} url={assetUrl} />
        </div>
      ) : (
        <>
          <div className="panel">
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
          </div>
          <div className="split">
            <div className="panel">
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
                  <button className="item" aria-pressed={x === b} onClick={() => select(x.id)}>
                    <GripVertical size={16} />
                    {i + 1}. {text(x.data.heading) || labels[x.type]}
                    {!x.visible ? ' · Ẩn' : ''}
                  </button>
                  {x === b && (
                    <div className="tools">
                      <button aria-label="Lên" onClick={() => move(i, i - 1)}>
                        <ArrowUp size={15} />
                      </button>
                      <button aria-label="Xuống" onClick={() => move(i, i + 1)}>
                        <ArrowDown size={15} />
                      </button>
                      <button
                        aria-label="Xóa khối"
                        onClick={() => {
                          set({ ...p, blocks: p.blocks.filter((v) => v !== x) });
                          select('');
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
              <select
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
                <option disabled value="">
                  + Thêm khối
                </option>
                {blockTypes.options.map((t) => (
                  <option key={t} value={t}>
                    {labels[t]}
                  </option>
                ))}
              </select>
            </div>
            {b ? (
              <div className="panel" key={b.id}>
                <div className="studio-row">
                  <h2>{labels[b.type]}</h2>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={b.visible}
                      onChange={(e) => change({ visible: e.target.checked })}
                    />
                    Hiển thị
                  </label>
                </div>
                {b.type === 'spacer' ? (
                  <label>
                    Chiều cao (px)
                    <input type="number" value={b.data.size} onChange={(e) => data({ size: +e.target.value })} />
                  </label>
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
                        <label>
                          Danh mục
                          <select
                            value={b.data.categorySlug}
                            onChange={(e) => data({ categorySlug: e.target.value })}
                          >
                            <option value="">Món nổi bật</option>
                            {menuData.categories.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.title.vi}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Số món tối đa
                          <input
                            type="number"
                            min={1}
                            max={12}
                            value={b.data.limit}
                            onChange={(e) => data({ limit: Number(e.target.value) })}
                          />
                        </label>
                      </div>
                    )}
                    {b.type === 'map' && (
                      <label>
                        Địa chỉ chỉ đường
                        <input value={b.data.query} onChange={(e) => data({ query: e.target.value })} />
                      </label>
                    )}
                    {b.type === 'cards' && (
                      <>
                        {b.data.items.map((item, i) => (
                          <div className="panel" key={i}>
                            <Translated
                              label={'Thẻ ' + (i + 1)}
                              value={item.title}
                              change={(title) => card(i, { title })}
                            />
                            <Translated label="Mô tả" value={item.text} change={(text) => card(i, { text })} />
                            <label>
                              Liên kết
                              <input value={item.href} onChange={(e) => card(i, { href: e.target.value })} />
                            </label>
                            <div className="tools">
                              <MediaPicker preview={preview} onPick={(m) => card(i, { mediaId: m.id })} />
                              {item.mediaId && (
                                <button onClick={() => card(i, { mediaId: null })}>
                                  <img className="thumb" src={assetUrl(item.mediaId)} alt="" />
                                  Bỏ ảnh
                                </button>
                              )}
                              <button
                                className="danger"
                                onClick={() => data({ items: b.data.items.filter((v) => v !== item) })}
                              >
                                Xóa thẻ
                              </button>
                            </div>
                          </div>
                        ))}
                        <button
                          disabled={b.data.items.length >= 12}
                          onClick={() =>
                            data({ items: [...b.data.items, { title: {}, text: {}, href: '', mediaId: null }] })
                          }
                        >
                          + Thêm thẻ
                        </button>
                      </>
                    )}
                    {['hero', 'image', 'gallery', 'cards'].includes(b.type) && (
                      <div className="tools">
                        {b.data.images.map((id) => (
                          <button
                            key={id}
                            aria-label="Bỏ ảnh"
                            onClick={() => data({ images: b.data.images.filter((x) => x !== id) })}
                          >
                            <img className="thumb" src={assetUrl(id)} alt="" />×
                          </button>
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
                        <label>
                          Liên kết
                          <input
                            value={b.data.href}
                            placeholder="/online-bestellen/"
                            onChange={(e) => data({ href: e.target.value })}
                          />
                        </label>
                      </>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="panel empty">Chọn hoặc thêm một khối để chỉnh sửa.</div>
            )}
          </div>
        </>
      )}
    </>
  );
}
