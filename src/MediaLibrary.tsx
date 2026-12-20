import { useState } from 'react';
import { ImagePlus, Upload, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { prepareImage } from './lib/image-upload';
import { api, text, Translated, useAction, useResource } from './Studio';
import { mediaUrl, type Localized } from './domain/media-contract';
export type Asset = { id: string; url: string; filename: string; alt: Localized; width: number; height: number };
const sample: Asset[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    filename: 'bun-cha.jpg',
    url: '/restaurant/bun-cha.jpg',
    alt: { vi: 'Bún chả' },
    width: 0,
    height: 0,
  },
];
export const assetUrl = (id: string) => sample.find((x) => x.id === id)?.url || mediaUrl(id);
export async function uploadAsset(file: File, preview: boolean) {
  if (file.size > 5 * 1024 * 1024) throw Error('Chọn ảnh tối đa 5 MB.');
  const image = await prepareImage(file);
  if (!preview)
    return (await api<{ url: string }>('admin-media', 'POST', { filename: file.name, data: image })).url;
  sample.unshift({ id: crypto.randomUUID(), url: image, filename: file.name, alt: {}, width: 0, height: 0 });
  return image;
}
export function MediaLibrary({ preview, pick }: { preview: boolean; pick?: (a: Asset) => void }) {
  const [q, search] = useState(''),
    [page, go] = useState(1),
    [editing, edit] = useState<Asset>(),
    [zoom, show] = useState<Asset>(),
    [progress, update] = useState('');
  const { data, set, refresh, loading } = useResource(
    'admin-media&page=' + page + '&q=' + encodeURIComponent(q),
    preview,
    { items: preview ? sample : [], more: false },
  );
  const { busy, run } = useAction();
  function upload(input: FileList | null) {
    const files = Array.from(input ?? []);
    if (!files.length) return;
    void run(
      async () => {
        try {
          for (const [i, file] of files.entries()) {
            update('Đang xử lý ' + (i + 1) + ' / ' + files.length);
            await uploadAsset(file, preview);
          }
        } finally {
          if (preview) set({ items: [...sample], more: false });
          else refresh();
          update('');
          search('');
          go(1);
        }
      },
      'Đã thêm ' + files.length + ' ảnh',
    );
  }
  const visible = data.items.filter((x) => !preview || x.filename.toLowerCase().includes(q.toLowerCase()));
  return (
    <section className="studio">
      {!pick && (
        <div className="studio-row">
          <h1>Thư viện ảnh</h1>
          <input
            type="search"
            placeholder="Tìm theo tên tệp"
            value={q}
            onChange={(e) => {
              search(e.target.value);
              go(1);
            }}
          />
        </div>
      )}
      <label
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          upload(e.dataTransfer.files);
        }}
      >
        <Upload size={20} />
        {progress || 'Thả ảnh vào đây hoặc chọn từ máy'}
        <small>JPG, PNG, WebP · tối đa 5 MB trước nén</small>
        <input
          multiple
          hidden
          type="file"
          disabled={busy}
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            upload(e.target.files);
            e.target.value = '';
          }}
        />
      </label>
      {pick && (
        <input
          placeholder="Tìm ảnh"
          value={q}
          onChange={(e) => {
            search(e.target.value);
            go(1);
          }}
        />
      )}
      {editing && (
        <div className="panel">
          <Translated label="Văn bản thay thế" value={editing.alt} change={(alt) => edit({ ...editing, alt })} />
          <div className="tools">
            <button type="button" onClick={() => edit(undefined)}>
              Đóng
            </button>
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (preview) {
                    Object.assign(
                      sample.find((x) => x.id === editing.id)!,
                      editing,
                    );
                    set({ items: [...sample], more: false });
                  } else {
                    await api('admin-media', 'PATCH', { id: editing.id, alt: editing.alt });
                    refresh();
                  }
                  edit(undefined);
                })
              }
            >
              Lưu mô tả
            </button>
          </div>
        </div>
      )}
      {!visible.length && <p className="empty">{loading ? 'Đang tải…' : 'Chưa có ảnh phù hợp'}</p>}
      <Dialog
        open={!!zoom}
        onOpenChange={(v) => {
          if (!v) show(undefined);
        }}
      >
        <DialogContent className="sm:max-w-3xl" aria-describedby={undefined}>
          <DialogTitle>{zoom?.filename}</DialogTitle>
          {zoom && (
            <img
              style={{ width: '100%', maxHeight: '72dvh', objectFit: 'contain' }}
              src={zoom.url}
              alt={text(zoom.alt)}
            />
          )}
        </DialogContent>
      </Dialog>
      <div className="media-grid">
        {visible.map((x) => (
          <article key={x.id} className="tile">
            <button className="zoom-media" type="button" aria-label={'Xem ' + x.filename} onClick={() => show(x)}>
              <img loading="lazy" src={preview ? x.url : x.url + '&size=thumb'} alt={text(x.alt)} />
            </button>
            <strong title={x.filename}>{x.filename}</strong>
            {!!x.width && (
              <small>
                {x.width} × {x.height} px
              </small>
            )}
            {pick ? (
              <button type="button" onClick={() => pick(x)}>
                Chọn ảnh
              </button>
            ) : (
              <div className="studio-row">
                <button type="button" onClick={() => edit(x)}>
                  Mô tả
                </button>
                <button
                  className="danger"
                  type="button"
                  aria-label={'Xóa ' + x.filename}
                  disabled={busy}
                  onClick={() => {
                    if (confirm('Xóa ảnh này?'))
                      void run(async () => {
                        if (preview) {
                          sample.splice(sample.indexOf(x), 1);
                          set({ items: [...sample], more: false });
                        } else {
                          await api('admin-media&id=' + x.id, 'DELETE');
                          refresh();
                        }
                        edit(undefined);
                      }, 'Đã xóa ảnh');
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
      {(page > 1 || data.more) && (
        <div className="tools">
          <button type="button" disabled={page === 1} onClick={() => go(page - 1)}>
            Trước
          </button>
          {page}
          <button type="button" disabled={!data.more} onClick={() => go(page + 1)}>
            Sau
          </button>
        </div>
      )}
    </section>
  );
}
export function MediaPicker({ preview, onPick }: { preview: boolean; onPick: (a: Asset) => void }) {
  const [open, set] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" onClick={() => set(true)}>
        <ImagePlus size={16} />
        Thư viện ảnh
      </Button>
      <Dialog open={open} onOpenChange={set}>
        <DialogContent aria-describedby={undefined} className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl">
          <DialogTitle>Chọn ảnh</DialogTitle>
          <MediaLibrary
            preview={preview}
            pick={(a) => {
              onPick(a);
              set(false);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
