import { toast } from 'sonner';
import { useState } from 'react';
import { api, text, Translated, useResource, useAction } from './Studio';
import { MediaPicker, assetUrl } from './MediaLibrary';
import { announcementInput, current, type Announcement } from './domain/announcements-contract';
import { localDateTime, utcDateTime } from './studio-time';
const blank: Announcement = {
  id: '',
  kind: 'banner',
  content: { title: {}, body: {}, ctaLabel: {}, ctaHref: '' },
  active: false,
  dismissible: true,
  media_id: null,
  starts_at: null,
  ends_at: null,
};
export function Announcements({ preview }: { preview: boolean }) {
  const { data, set, refresh } = useResource<Announcement[]>('admin-announcements', preview, []);
  const [a, edit] = useState<Announcement>(),
    { busy, run } = useAction();
  function save(remove = false) {
    if (!a || (remove && !confirm('Xóa thông báo này?'))) return;
    void run(
      async () => {
        const x = announcementInput.safeParse(a);
        if (!remove && !x.success) throw Error('Kiểm tra tiêu đề, đường dẫn và thời gian kết thúc.');
        if (preview) {
          const rest = data.filter((v) => v.id !== a.id);
          set(remove ? rest : [{ ...a, id: a.id || crypto.randomUUID() }, ...rest]);
        } else {
          await api(
            'admin-announcements' + (a.id ? '&id=' + a.id : ''),
            remove ? 'DELETE' : a.id ? 'PATCH' : 'POST',
            remove ? undefined : x.data,
          );
          refresh();
        }
        edit(undefined);
      },
      remove ? 'Đã xóa' : 'Đã lưu thông báo',
    );
  }
  return (
    <section className="studio">
      <div className="studio-row">
        <h1>Thông báo</h1>
        <button className="primary" onClick={() => edit(blank)}>
          + Tạo thông báo
        </button>
      </div>
      <div className="split">
        <div className="panel">
          {!data.length && <p>Chưa có thông báo.</p>}
          {data.map((v) => (
            <button className="item" key={v.id} onClick={() => edit(v)} aria-pressed={a?.id === v.id}>
              {text(v.content.title)}
              <small>
                {!v.active
                  ? 'Đã tắt'
                  : current(v)
                    ? 'Đang hiện'
                    : v.starts_at && Date.parse(v.starts_at) > Date.now()
                      ? 'Hẹn giờ'
                      : 'Hết hạn'}
              </small>
            </button>
          ))}
        </div>
        {a ? (
          <div className="panel">
            <div className="tools">
              {(['banner', 'popup'] as const).map((k) => (
                <button key={k} aria-pressed={a.kind === k} onClick={() => edit({ ...a, kind: k })}>
                  {k === 'banner' ? 'Thanh thông báo' : 'Popup'}
                </button>
              ))}
            </div>
            {(['title', 'body', 'ctaLabel'] as const).map((k, i) => (
              <Translated
                key={k}
                long={i === 1}
                label={['Tiêu đề', 'Nội dung', 'Chữ trên nút'][i]}
                value={a.content[k]}
                change={(v) => edit({ ...a, content: { ...a.content, [k]: v } })}
              />
            ))}
            <label>
              Đường dẫn
              <input
                value={a.content.ctaHref}
                placeholder="/online-bestellen/"
                onChange={(e) => edit({ ...a, content: { ...a.content, ctaHref: e.target.value } })}
              />
            </label>
            <div className="tools">
              <MediaPicker preview={preview} onPick={(v) => edit({ ...a, media_id: v.id })} />
              {a.media_id && (
                <>
                  <img width={90} src={assetUrl(a.media_id)} alt="" />
                  <button onClick={() => edit({ ...a, media_id: null })}>Gỡ ảnh</button>
                </>
              )}
            </div>
            <div className="fields">
              {(['starts_at', 'ends_at'] as const).map((key, i) => (
                <label key={key}>
                  {i ? 'Kết thúc' : 'Bắt đầu'} (Berlin)
                  <input
                    type="datetime-local"
                    value={localDateTime(a[key])}
                    onChange={(e) => {
                      const value = utcDateTime(e.target.value);
                      if (value || !e.target.value) edit({ ...a, [key]: value });
                      else toast.error('Giờ này không tồn tại tại Berlin. Chọn giờ khác.');
                    }}
                  />
                </label>
              ))}
            </div>
            <div className="tools">
              <label className="check">
                <input
                  type="checkbox"
                  checked={a.active}
                  onChange={(e) => edit({ ...a, active: e.target.checked })}
                />
                Bật thông báo
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={a.dismissible}
                  onChange={(e) => edit({ ...a, dismissible: e.target.checked })}
                />
                {a.kind === 'popup' ? 'Nhớ khi khách đóng' : 'Cho phép đóng'}
              </label>
            </div>
            <div className="studio-row">
              <button className="primary" disabled={busy} onClick={() => save()}>
                Lưu thông báo
              </button>
              {a.id && (
                <button disabled={busy} className="danger" onClick={() => save(true)}>
                  Xóa
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="panel">
            <h2>Thông báo trên website</h2>
            <p>Chọn một thông báo để sửa hoặc tạo mới. Để trống thời gian nếu muốn hiển thị liên tục.</p>
          </div>
        )}
      </div>
    </section>
  );
}
