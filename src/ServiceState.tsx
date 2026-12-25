import { useState } from 'react';
import { Bike, Pause, Play } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ConfirmDelete } from '@/components/ConfirmDelete';
import { Sheet } from '@/components/Sheet';
import { formError } from '@/lib/feedback';
import { api } from '@/lib/api';
import type { ShopState } from '@/lib/shop';
import { when } from './admin-data';

const pauses: [label: string, pause: number | 'today' | 'off'][] = [
  ['15 phút', 15],
  ['30 phút', 30],
  ['1 giờ', 60],
  ['2 giờ', 120],
  ['Hết hôm nay', 'today'],
  ['Đến khi mở lại', 'off'],
];

function PauseSheet({ save, close }: { save: (body: object) => Promise<boolean>; close: () => void }) {
  const [length, setLength] = useState<number | 'today' | 'off'>(30);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    const done = await save(length === 'off' ? { accepting: false } : { pause: length, message });
    setBusy(false);
    if (done) close();
  };
  return (
    <Sheet title="Tạm ngưng nhận đơn" description="Khách vẫn xem được thực đơn. Đơn đã nhận không bị ảnh hưởng." close={close}>
      <div className="ow-chips ow-chips-3" role="group" aria-label="Tạm ngưng bao lâu">
        {pauses.map(([label, value]) => (
          <button type="button" key={label} aria-pressed={length === value} onClick={() => setLength(value)}>{label}</button>
        ))}
      </div>
      {length !== 'off' && (
        <Label className="ow-field">
          Lời nhắn cho khách (không bắt buộc)
          <Input maxLength={200} value={message} placeholder="Ví dụ: Küche ist gerade voll" onChange={(e) => setMessage(e.target.value)}/>
        </Label>
      )}
      <Button className="ow-wide" disabled={busy} onClick={() => void submit()}><Pause/>Tạm ngưng</Button>
    </Sheet>
  );
}

/** Whether guests can order right now, and the button that changes it. */
export function ServiceState({ shop, setShop, preview }: {
  shop: ShopState;
  setShop: (next: ShopState) => void;
  preview: boolean;
}) {
  const [pausing, setPausing] = useState(false);
  const save = async (body: object) => {
    if (preview) return true;
    try {
      setShop(await api<ShopState>('admin-settings', 'PATCH', body));
      return true;
    } catch (e) {
      formError((e as Error).message);
      return false;
    }
  };
  const open = async (body: object) => {
    if (await save(body)) toast.success('Đang nhận đơn trở lại.');
  };
  const reason = shop.closedReason;
  const back = shop.opensAt ? 'Nhận lại lúc ' + when(shop.opensAt) : '';
  const [title, detail] =
    reason === null ? ['Đang nhận đơn', 'Xong sau ' + shop.preparation_minutes + ' phút']
    : reason === 'paused' ? ['Đang tạm ngưng', back]
    : reason === 'holiday' ? ['Hôm nay nghỉ', back]
    : reason === 'hours' ? ['Ngoài giờ nhận đơn', back]
    : ['Chưa nhận đơn', 'Khách xem được thực đơn nhưng chưa đặt được'];
  // An API that knows nothing about deliveries yet must not take the order page down.
  const areas = shop.delivery ?? [], drives = areas.length > 0;
  const drive = async (delivery: boolean) => {
    if (await save({ delivery })) toast.success(delivery ? 'Khách đặt giao tận nơi được rồi.' : 'Đã tắt giao tận nơi. Khách vẫn đến lấy được.');
  };
  return (
    <>
    <section className={'ow-state ' + (reason ?? 'open')} aria-label="Trạng thái nhận đơn">
      <i aria-hidden/>
      <div><b>{title}</b><small>{detail}</small></div>
      {reason === 'paused' && <Button onClick={() => void open({ pause: 'resume' })}><Play/>Mở lại</Button>}
      {reason === 'off' && (
        <ConfirmDelete title="Bật nhận đơn?" description="Khách có thể đặt món ngay trên trang của tiệm." action="Bật nhận đơn"
          onConfirm={() => void open({ accepting: true })}>
          <Button><Play/>Bật</Button>
        </ConfirmDelete>
      )}
      {(reason === null || reason === 'hours') && <Button variant="outline" onClick={() => setPausing(true)}><Pause/>Tạm ngưng</Button>}
      {pausing && <PauseSheet save={save} close={() => setPausing(false)}/>}
    </section>
    {(drives || shop.deliveryOff) && (
      <section className={'ow-state ' + (drives ? 'open' : 'off')} aria-label="Giao tận nơi">
        <i aria-hidden/>
        <div><b>{drives ? 'Có giao tận nơi' : 'Đang tắt giao tận nơi'}</b><small>{drives ? areas.map((area) => area.zip).join(', ') : 'Khách chỉ tự đến lấy'}</small></div>
        <Button variant="outline" onClick={() => void drive(!drives)}><Bike/>{drives ? 'Tắt giao' : 'Bật giao'}</Button>
      </section>
    )}
    </>
  );
}
