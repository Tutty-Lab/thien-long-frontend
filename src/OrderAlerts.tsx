import { useState } from 'react';
import { BellRing, Share } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import type { Push } from '@/lib/push';
import { tenantKey } from '@/lib/tenant';

const KEY = tenantKey('order-alerts-later');
const later = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

const Steps = () => (
  <ol className="ow-steps">
    <li>Bấm nút Chia sẻ <Share aria-hidden/> của Safari.</li>
    <li>Chọn <b>Thêm vào MH chính</b> (tiếng Đức: <span lang="de">Zum Home-Bildschirm</span>).</li>
    <li>Mở tiệm từ biểu tượng vừa thêm, đăng nhập rồi bật báo đơn.</li>
  </ol>
);

/** Offered once on the order page: without it the phone is silent as soon as its screen goes dark. */
export function AlertCard({ push }: { push: Push }) {
  const [hidden, setHidden] = useState(later);
  if (hidden || (push.state !== 'off' && push.state !== 'install')) return null;
  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* private mode: offered again next time */
    }
  };
  return (
    <section className="ow-alerts" aria-label="Báo đơn khi tắt màn hình">
      <i><BellRing aria-hidden/></i>
      <div>
        <b>Báo đơn cả khi tắt màn hình</b>
        <small>Có đơn mới là máy này kêu, kể cả lúc bạn đã đóng trang.</small>
        {push.state === 'install' && <Steps/>}
      </div>
      <footer>
        <Button variant="ghost" onClick={dismiss}>{push.state === 'install' ? 'Đã hiểu' : 'Để sau'}</Button>
        {push.state === 'off' && <Button disabled={push.busy} onClick={() => void push.toggle()}>{push.busy && <Spinner/>}Bật báo đơn</Button>}
      </footer>
    </section>
  );
}

const HINTS: Record<Push['state'], string> = {
  checking: 'Đang kiểm tra máy này…',
  on: 'Có đơn mới là máy này kêu, kể cả lúc đã đóng trang.',
  off: 'Có đơn mới là máy này kêu, kể cả lúc đã đóng trang.',
  blocked: 'Trình duyệt đang chặn thông báo của trang này. Hãy cho phép Thông báo trong cài đặt của trình duyệt rồi mở lại trang.',
  unsupported: 'Trình duyệt này không báo được khi đã đóng trang. Hãy dùng Chrome, Edge, Firefox hoặc Safari bản mới.',
  install: 'iPhone chỉ báo được khi bạn mở tiệm từ màn hình chính:',
};
type Setting = { on: boolean; toggle: () => void };
/** What this one device does when an order comes in; takes effect at once and is not part of the shop's settings. */
export function DeviceSettings({ push, bell, printing }: { push: Push; bell: Setting; printing: Setting }) {
  const able = push.state === 'on' || push.state === 'off';
  return (
    <section className="ow-panel ow-device">
      <h2>Máy này</h2>
      <p className="ow-hint">Chỉ áp dụng cho máy bạn đang cầm.</p>
      <label className="ow-toggle">
        <span><b>Chuông khi đang mở trang</b><small>Kêu tới khi bạn nhận hoặc từ chối đơn.</small></span>
        <Switch checked={bell.on} onCheckedChange={bell.toggle} aria-label="Chuông khi đang mở trang"/>
      </label>
      <label className="ow-toggle">
        <span><b>Báo cả khi tắt màn hình</b><small>{HINTS[push.state]}</small></span>
        {push.state !== 'install' && <Switch checked={push.state === 'on'} disabled={!able || push.busy} onCheckedChange={() => void push.toggle()} aria-label="Báo cả khi tắt màn hình"/>}
      </label>
      {push.state === 'install' && <Steps/>}
      <label className="ow-toggle">
        <span><b>Tự in Bon</b><small>Mở hộp in ngay khi đơn vào bếp. Chỉ bật trên máy có nối máy in.</small></span>
        <Switch checked={printing.on} onCheckedChange={printing.toggle} aria-label="Tự in Bon"/>
      </label>
    </section>
  );
}
