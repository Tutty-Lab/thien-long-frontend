import { useState } from 'react';
import { ChevronDown, Copy, ExternalLink, ImageDown, Printer, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isAccent, readableAccent } from '@/lib/accent';
import { api } from '@/lib/api';
import { formError } from '@/lib/feedback';
import { printPaper } from '@/lib/paper';
import { qrPath } from '@/lib/qr';
import { canSend, copyText, givePicture, sendLink } from '@/lib/share';
import type { ShopState } from '@/lib/shop';
import { MOST_TABLES, tablesOf } from '@/lib/tables';
import { isFlagship, tenantKey, withTenant } from '@/lib/tenant';
import { QrCode } from './KitchenAccess';

// What guests read on the paper, in the language of the ordering page.
const WORDS = {
  de: { table: 'Tisch', seated: 'Code scannen und am Tisch bestellen', home: 'Code scannen und online bestellen', button: 'Online bestellen' },
  vi: { table: 'Bàn', seated: 'Quét mã để gọi món', home: 'Quét mã để đặt món', button: 'Đặt món online' },
  en: { table: 'Table', seated: 'Scan the code to order at your table', home: 'Scan the code to order online', button: 'Order online' },
};
const KEY = tenantKey('qr-tables');
const COPIED = 'Đã sao chép link đặt món.';

/** The address guests order at; with a table, the one behind the code on that table. */
const orderLink = (table = '') => location.origin + withTenant((isFlagship ? '/online-bestellen/' : '/') + (table && '?tisch=' + table));

/** One card for each code: six to a sheet of A4, or a single big one. */
function printCodes(cards: { title: string; link: string; text: string; foot: string }[]) {
  const paper = document.createElement('section');
  paper.className = cards.length > 1 ? 'ow-codes' : 'ow-codes one';
  for (const { title, link, text, foot } of cards) {
    const { path, size } = qrPath(link);
    const card = document.createElement('figure');
    card.innerHTML = `<b></b><svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><path d="${path}"/></svg><span></span><small></small>`;
    for (const [tag, value] of [['b', title], ['span', text], ['small', foot]]) card.querySelector(tag)!.textContent = value;
    paper.append(card);
  }
  printPaper(paper);
}

function saveCode(link: string, name: string) {
  const { path, size } = qrPath(link);
  const scale = Math.ceil(1200 / size);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * scale;
  const pen = canvas.getContext('2d')!;
  pen.scale(scale, scale);
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, size, size);
  pen.fillStyle = '#000';
  pen.fill(new Path2D(path));
  canvas.toBlob((picture) => { if (picture) void givePicture(picture, name); });
}

/** How guests find the ordering page: its link, a code for the counter, one for every table, a button for another website. */
export function QrCodes({ shop, setShop, preview }: { shop: ShopState; setShop: (next: ShopState) => void; preview: boolean }) {
  const [typed, setTyped] = useState(() => localStorage.getItem(KEY) ?? '1-10');
  const [busy, setBusy] = useState(false);
  const words = WORDS[shop.language];
  const link = orderLink();
  const { tables, wrong } = tablesOf(typed);
  const color = isAccent(shop.accent) ? readableAccent(shop.accent) : '#c0532e';
  const style = `display:inline-block;padding:14px 26px;border-radius:12px;background:${color};color:#fff;font:600 16px/1.2 system-ui,sans-serif;text-decoration:none`;
  const html = `<a href="${link.replace(/&/g, '&amp;')}" style="${style}">${words.button}</a>`;

  const allowTables = async () => {
    setBusy(true);
    try {
      setShop(preview ? { ...shop, tableOrders: true } : await api<ShopState>('admin-settings', 'PATCH', { tableOrders: true }));
      toast.success('Đã bật gọi món tại bàn.');
    } catch (e) {
      formError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const printTables = () => {
    localStorage.setItem(KEY, typed);
    printCodes(tables.map((table) => ({ title: words.table + ' ' + table, link: orderLink(table), text: words.seated, foot: shop.name })));
  };
  return (
    <div className="ow-share">
      <section className="ow-panel">
        <h2>Link đặt món của tiệm</h2>
        <p className="ow-hint">Dán ở quầy, in lên tờ rơi, gắn vào Google Maps, Facebook hay Instagram.</p>
        <QrCode text={link} label="Mã QR mở trang đặt món"/>
        <a className="ow-link" href={link} target="_blank" rel="noreferrer">{link.replace(/^https?:\/\//, '')}</a>
        <div className="ow-decide">
          <Button variant="outline" onClick={() => void copyText(link, COPIED)}><Copy/>Sao chép</Button>
          {canSend
            ? <Button onClick={() => void sendLink({ title: shop.name, url: link }, COPIED)}><Send/>Gửi link</Button>
            : <Button asChild><a href={link} target="_blank" rel="noreferrer"><ExternalLink/>Mở thử</a></Button>}
          <Button variant="outline" onClick={() => printCodes([{ title: shop.name, link, text: words.home, foot: link.replace(/^https?:\/\//, '') }])}><Printer/>In mã</Button>
          <Button variant="outline" onClick={() => saveCode(link, 'qr-' + (shop.slug || 'tiem') + '.png')}><ImageDown/>Lưu ảnh</Button>
        </div>
      </section>
      <section className="ow-panel">
        <h2>Mã cho từng bàn</h2>
        <p className="ow-hint">Khách quét mã trên bàn rồi gọi món. Bon vào bếp đã có sẵn số bàn.</p>
        {!shop.tableOrders && (
          <div className="ow-switched-off" role="status">
            <span>Gọi món tại bàn đang tắt nên các mã này chưa dùng được.</span>
            <Button disabled={busy} onClick={() => void allowTables()}>Bật</Button>
          </div>
        )}
        <Label className="ow-field">
          Các bàn
          <Input value={typed} maxLength={300} autoCapitalize="characters" autoComplete="off" placeholder="1-10" onChange={(e) => setTyped(e.target.value)}/>
          <small>Ví dụ: 1-12, A1-A4</small>
        </Label>
        {wrong.length > 0 && <p className="ow-hint warn" role="alert">Chưa hiểu “{wrong.join('”, “')}”. Tên bàn chỉ gồm chữ không dấu, số và gạch ngang.</p>}
        {tables.length > MOST_TABLES && <p className="ow-hint warn" role="alert">Mỗi lần in nhiều nhất {MOST_TABLES} bàn.</p>}
        <Button className="ow-wide" disabled={!tables.length || tables.length > MOST_TABLES} onClick={printTables}><Printer/>In {tables.length} mã</Button>
        <p className="ow-hint">Mỗi tờ A4 được 6 mã. Chưa có máy in thì chọn “Lưu thành PDF” rồi gửi tiệm in.</p>
      </section>
      <details className="ow-panel">
        <summary><h2>Nút đặt món cho website khác</h2><ChevronDown aria-hidden/></summary>
        <p className="ow-hint">Tiệm đã có website riêng? Gửi đoạn mã này cho người làm website để thêm nút:</p>
        <p dangerouslySetInnerHTML={{ __html: html }} className="ow-sample"/>
        <pre>{html}</pre>
        <Button variant="outline" className="ow-wide" onClick={() => void copyText(html, 'Đã sao chép đoạn mã.')}><Copy/>Sao chép đoạn mã</Button>
      </details>
    </div>
  );
}
