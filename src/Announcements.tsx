import { ConfirmDelete } from '@/components/ConfirmDelete';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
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
    if (!a) return;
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
        <Button className="primary" onClick={() => edit(blank)}>
          + Tạo thông báo
        </Button>
      </div>
      <div className="split">
        <Card className="panel">
          {!data.length && <p>Chưa có thông báo.</p>}
          {data.map((v) => (
            <Button variant="outline" className="item" key={v.id} onClick={() => edit(v)} aria-pressed={a?.id === v.id}>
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
            </Button>
          ))}
        </Card>
        {a ? (
          <Card className="panel">
            <div className="tools">
              {(['banner', 'popup'] as const).map((k) => (
                <Button variant="outline" key={k} aria-pressed={a.kind === k} onClick={() => edit({ ...a, kind: k })}>
                  {k === 'banner' ? 'Thanh thông báo' : 'Popup'}
                </Button>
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
            <Label>
              Đường dẫn
              <Input
                value={a.content.ctaHref}
                placeholder="/online-bestellen/"
                onChange={(e) => edit({ ...a, content: { ...a.content, ctaHref: e.target.value } })}
              />
            </Label>
            <div className="tools">
              <MediaPicker preview={preview} onPick={(v) => edit({ ...a, media_id: v.id })} />
              {a.media_id && (
                <>
                  <img width={90} src={assetUrl(a.media_id)} alt="" />
                  <Button variant="outline" onClick={() => edit({ ...a, media_id: null })}>Gỡ ảnh</Button>
                </>
              )}
            </div>
            <div className="fields">
              {(['starts_at', 'ends_at'] as const).map((key, i) => (
                <Label key={key}>
                  {i ? 'Kết thúc' : 'Bắt đầu'} (Berlin)
                  <Input
                    type="datetime-local"
                    value={localDateTime(a[key])}
                    onChange={(e) => {
                      const value = utcDateTime(e.target.value);
                      if (value || !e.target.value) edit({ ...a, [key]: value });
                      else toast.error('Giờ này không tồn tại tại Berlin. Chọn giờ khác.');
                    }}
                  />
                </Label>
              ))}
            </div>
            <div className="tools">
              <Label className="check">
                <Checkbox
                  checked={a.active}
                  onCheckedChange={checked => edit({ ...a, active: (checked === true) })}
                />
                Bật thông báo
              </Label>
              <Label className="check">
                <Checkbox
                  checked={a.dismissible}
                  onCheckedChange={checked => edit({ ...a, dismissible: (checked === true) })}
                />
                {a.kind === 'popup' ? 'Nhớ khi khách đóng' : 'Cho phép đóng'}
              </Label>
            </div>
            <div className="studio-row">
              <Button className="primary" disabled={busy} onClick={() => save()}>
                Lưu thông báo
              </Button>
              {a.id && (
                <ConfirmDelete title="Xóa thông báo này?" onConfirm={() => void save(true)}><Button variant="destructive" disabled={busy} className="danger">
                  Xóa
                </Button></ConfirmDelete>
              )}
            </div>
          </Card>
        ) : (
          <Card className="panel">
            <h2>Thông báo trên website</h2>
            <p>Chọn một thông báo để sửa hoặc tạo mới. Để trống thời gian nếu muốn hiển thị liên tục.</p>
          </Card>
        )}
      </div>
    </section>
  );
}
