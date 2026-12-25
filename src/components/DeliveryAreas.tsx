import { useState } from 'react';
import { ChevronRight, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EuroInput } from '@/components/EuroInput';
import { RowButton } from '@/components/RowButton';
import { Sheet } from '@/components/Sheet';
import { deliveryArea } from '../domain/admin-contracts';
import type { DeliveryArea } from '@/lib/delivery';
import { money } from '../admin-data';

const fresh: DeliveryArea = { zip: '', place: '', feeCents: 0, minOrderCents: 0, freeFromCents: null, minutes: 15 };
export const areaText = (area: DeliveryArea) =>
  [area.feeCents ? 'phí ' + money(area.feeCents) : 'miễn phí', area.minOrderCents > 0 && 'đơn từ ' + money(area.minOrderCents)].filter(Boolean).join(' · ');

/** The postcodes the shop's own drivers go to. One row each; a tap opens the numbers. */
export function DeliveryAreas({ areas, change }: { areas: DeliveryArea[]; change: (next: DeliveryArea[]) => void }) {
  // The row being edited; one past the end is a new one.
  const [at, setAt] = useState<number | null>(null);
  return (
    <>
      {areas.length > 0 && (
        <ul className="ow-hours ow-areas">
          {areas.map((area, i) => (
            <li key={area.zip}>
              <RowButton onClick={() => setAt(i)}>
                <b>{area.zip} {area.place}</b>
                <span>{areaText(area)}</span>
                <ChevronRight aria-hidden/>
              </RowButton>
            </li>
          ))}
        </ul>
      )}
      <Button type="button" variant="outline" disabled={areas.length >= 40} onClick={() => setAt(areas.length)}><Plus/>Thêm khu vực giao</Button>
      {at !== null && (
        <AreaSheet key={at} area={areas[at] ?? { ...fresh, place: areas.at(-1)?.place ?? '' }} known={!!areas[at]} taken={areas.filter((_, i) => i !== at).map((x) => x.zip)}
          save={(area) => { change(areas[at] ? areas.map((x, i) => (i === at ? area : x)) : [...areas, area].sort((a, b) => a.zip.localeCompare(b.zip))); setAt(null); }}
          remove={() => { change(areas.filter((_, i) => i !== at)); setAt(null); }} close={() => setAt(null)}/>
      )}
    </>
  );
}

function AreaSheet({ area, known, taken, save, remove, close }: {
  area: DeliveryArea;
  known: boolean;
  taken: string[];
  save: (area: DeliveryArea) => void;
  remove: () => void;
  close: () => void;
}) {
  const [value, setValue] = useState(area);
  const [wrong, setWrong] = useState('');
  const set = (next: Partial<DeliveryArea>) => { setValue({ ...value, ...next }); setWrong(''); };
  const done = () => {
    const parsed = deliveryArea.safeParse(value);
    if (parsed.success && !taken.includes(parsed.data.zip)) return save(parsed.data);
    setWrong(parsed.success ? 'Mã bưu điện này đã có trong danh sách.' : ({
      zip: 'Mã bưu điện gồm 5 số.', place: 'Nhập tên thành phố hoặc khu.', minutes: 'Thời gian đi đường từ 5 đến 120 phút.',
    } as Record<string, string>)[String(parsed.error.issues[0].path[0])] ?? 'Số tiền tối đa là 1.000 €.');
  };
  return (
    <Sheet title={known ? 'Khu vực ' + area.zip : 'Thêm khu vực giao'} description="Mỗi mã bưu điện có phí và đơn tối thiểu riêng." close={close}>
      <div className="ow-pair">
        <Label className="ow-field">Mã bưu điện (PLZ)<Input inputMode="numeric" autoComplete="off" maxLength={5} placeholder="89518" value={value.zip} onChange={(e) => set({ zip: e.target.value.replace(/\D/g, '') })}/></Label>
        <Label className="ow-field">Nơi giao<Input maxLength={60} autoComplete="off" placeholder="Heidenheim" value={value.place} onChange={(e) => set({ place: e.target.value })}/></Label>
      </div>
      <div className="ow-pair">
        <Label className="ow-field">Phí giao (€)<EuroInput cents={value.feeCents} placeholder="0" change={(feeCents) => set({ feeCents })}/></Label>
        <Label className="ow-field">Đơn tối thiểu (€)<EuroInput cents={value.minOrderCents} placeholder="0" change={(minOrderCents) => set({ minOrderCents })}/></Label>
      </div>
      <div className="ow-pair">
        <Label className="ow-field">Miễn phí giao từ (€)<EuroInput cents={value.freeFromCents ?? 0} placeholder="Không" change={(cents) => set({ freeFromCents: cents || null })}/></Label>
        <Label className="ow-field">Đi đường (phút)<Input type="number" inputMode="numeric" min={5} max={120} value={value.minutes || ''} onChange={(e) => set({ minutes: Number(e.target.value) })}/></Label>
      </div>
      <p className="ow-hint">Đơn tối thiểu tính theo tiền món, chưa gồm phí giao.</p>
      {wrong && <p className="ow-hint warn" role="alert">{wrong}</p>}
      <Button type="button" className="ow-wide" onClick={done}>Xong</Button>
      {known && <Button type="button" variant="ghost" onClick={remove}><Trash2/>Không giao tới đây nữa</Button>}
    </Sheet>
  );
}
