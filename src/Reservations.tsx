import { useState } from 'react';
import { CalendarCheck, CalendarDays, Check, ChevronLeft, ChevronRight, Mail, Phone, Settings2, UtensilsCrossed, X } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet } from '@/components/Sheet';
import { WeekHours } from '@/components/WeekHours';
import { formError } from '@/lib/feedback';
import { useLive } from '@/lib/live';
import { api } from '@/lib/api';
import { clock, dayOf, dishCount, money } from './admin-data';
import { Dishes } from './AdminOrders';
import { Toggle } from './AdminSettings';
import { settingsInput, type Booking, type Settings } from './domain/reservations-contract';

const labels: Record<Booking['status'], string> = {
  pending: 'Chờ duyệt',
  confirmed: 'Đã xác nhận',
  seated: 'Đã ngồi',
  cancelled: 'Đã hủy',
  no_show: 'Không đến',
};
const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const shift = (date: string, days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
const weekday = (date: string) => (new Date(date).getUTCDay() + 6) % 7;
const spoken = (date: string, today: string) =>
  date === today ? 'Hôm nay' : date === shift(today, 1) ? 'Ngày mai' : WEEKDAYS[weekday(date)] + ', ' + date.slice(8) + '.' + date.slice(5, 7) + '.';
const people = (list: Booking[]) =>
  list.filter((b) => b.status !== 'cancelled' && b.status !== 'no_show').reduce((sum, b) => sum + b.party_size, 0);

const sample: Booking[] = [
  { id: 'demo', key: 'demo', name: 'Khách minh họa', party_size: 4, phone: '—', status: 'pending', note: 'Bàn gần cửa sổ', reserved_at: new Date(Date.now() + 7_200_000).toISOString(),
    orders: [{ number: 7, status: 'NEW', total_cents: 3350, note: '', items: [{ name: 'Phở bò tái lăn đặc biệt', quantity: 2, unitCents: 1250 }, { name: 'Nem cua bể giòn rụm (2 cuốn)', quantity: 1, unitCents: 850 }] }] },
  { id: 'demo2', key: 'demo2', name: 'Familie Weber', party_size: 6, phone: '—', status: 'confirmed', note: '', reserved_at: new Date(Date.now() + 9_000_000).toISOString() },
];
const defaults: Settings = {
  reservations_enabled: false, slot_minutes: 30, max_party: 10, lead_minutes: 60, window_days: 30, capacity_per_slot: null, preorder: false,
  schedule: Array.from({ length: 7 }, () => []),
};

const numbers = {
  max_party: 'Tối đa mấy khách mỗi lượt đặt',
  lead_minutes: 'Phải đặt trước ít nhất (phút)',
  window_days: 'Đặt trước xa nhất (ngày)',
  slot_minutes: 'Cách nhau giữa hai giờ đặt (phút)',
  capacity_per_slot: 'Tối đa mấy khách cùng một giờ (trống = không giới hạn)',
} as const;

const dishesOf = (b: Booking) => (b.orders ?? []).reduce((sum, order) => sum + dishCount(order), 0);
/** What the guests have chosen for their table. */
function TableDishes({ booking }: { booking: Booking }) {
  return booking.orders?.map((order) => (
    <section className="ow-preorder" key={order.number}>
      <p className="ow-wish"><UtensilsCrossed aria-hidden/>Món đặt trước · đơn #{order.number} · {money(order.total_cents)}</p>
      <Dishes order={order}/>
    </section>
  ));
}

function BookingSettings({ value, preview, saved, close }: { value: Settings; preview: boolean; saved: (next: Settings) => void; close: () => void }) {
  const [s, setSettings] = useState(value);
  const [busy, setBusy] = useState(false);
  const set = (next: Partial<Settings>) => setSettings({ ...s, ...next });
  const save = async () => {
    const parsed = settingsInput.safeParse(s);
    if (!parsed.success)
      return formError(s.reservations_enabled && !s.schedule.some((day) => day.length) ? 'Đặt ít nhất một khung giờ rồi mới bật.' : 'Kiểm tra lại các con số vừa nhập.');
    setBusy(true);
    try {
      if (!preview) await api('admin-reservation-settings', 'PUT', parsed.data);
      saved(parsed.data);
      toast.success(preview ? 'Bản xem mẫu, không lưu.' : 'Đã lưu cài đặt đặt bàn.');
      close();
    } catch (e) {
      formError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet title="Cài đặt đặt bàn" close={close}>
      <Toggle title="Nhận đặt bàn trên web" hint="Khách gửi yêu cầu, bạn duyệt." checked={s.reservations_enabled} change={(reservations_enabled) => set({ reservations_enabled })}/>
      <Toggle title="Cho chọn món khi đặt bàn" hint="Khách đặt bàn xong chọn món luôn. Xác nhận bàn là nhận cả món." checked={s.preorder} change={(preorder) => set({ preorder })}/>
      <WeekHours schedule={s.schedule} change={(schedule) => set({ schedule })}/>
      {Object.entries(numbers).map(([key, label]) => (
        <Label className="ow-field" key={key}>
          {label}
          <Input type="number" inputMode="numeric" value={s[key as keyof typeof numbers] ?? ''}
            onChange={(e) => set({ [key]: e.target.value === '' && key === 'capacity_per_slot' ? null : Number(e.target.value) })}/>
        </Label>
      ))}
      <Button className="ow-wide" disabled={busy} onClick={() => void save()}>{busy ? 'Đang lưu…' : 'Lưu'}</Button>
    </Sheet>
  );
}

/** Table bookings: requests waiting for an answer first, whatever day they are for, then one day at a time. */
export function Reservations({ preview, onChange }: { preview: boolean; onChange: () => void }) {
  const today = dayOf(Date.now());
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState('');
  const [selected, setSelected] = useState('');
  const [editing, setEditing] = useState(false);
  const monday = shift(date, -weekday(date));
  const week = WEEKDAYS.map((_, i) => shift(monday, i));
  const range = (from: string, to: string) => (preview ? null : 'admin-reservations&from=' + from + '&to=' + to);
  const open = useLive<Booking[]>(preview ? null : range(today, shift(today, 365)) + '&status=pending', 60_000, preview ? sample.slice(0, 1) : []);
  const shown = useLive<Booking[]>(range(week[0], week[6]), 60_000, preview ? sample : []);
  const settings = useLive<Settings>(preview ? null : 'admin-reservation-settings', 3_600_000, defaults);
  const forDay = (day: string) => shown.data.filter((b) => dayOf(b.reserved_at) === day);
  const list = forDay(date);
  const detail = [...shown.data, ...open.data].find((b) => b.id === selected);

  const answer = async (booking: Booking, status: Booking['status']) => {
    setBusy(booking.id);
    try {
      if (preview) {
        const next = (rows: Booking[]) => rows.map((b) => (b.id === booking.id ? { ...b, status } : b));
        shown.setData(next(shown.data));
        open.setData(next(open.data).filter((b) => b.status === 'pending'));
      } else {
        await api('admin-reservations&id=' + booking.id, 'PATCH', { status });
        await Promise.all([open.reload(), shown.reload()]);
        onChange();
      }
      setSelected('');
      toast.success(booking.name + ': ' + labels[status].toLowerCase());
    } catch (e) {
      formError((e as Error).message);
    } finally {
      setBusy('');
    }
  };
  const ready = preview || settings.loaded;
  return (
    <section className="ow-booking">
      {ready && (
        <section className={'ow-state ' + (settings.data.reservations_enabled ? 'open' : 'off')}>
          <i aria-hidden/>
          <div><b>{settings.data.reservations_enabled ? 'Đang nhận đặt bàn' : 'Đặt bàn đang tắt'}</b><small>{settings.data.reservations_enabled ? 'Khách gửi yêu cầu trên web' : 'Khách không thấy form đặt bàn'}</small></div>
          <Button variant="outline" onClick={() => setEditing(true)}><Settings2/>Cài đặt</Button>
        </section>
      )}
      {open.data.map((b) => (
        <article className="ow-card new" key={b.id}>
          <div className="ow-card-head">
            <strong className="ow-number">{b.party_size}</strong>
            <span><b>{b.name}</b><small>{b.party_size} khách · {b.phone}</small></span>
          </div>
          <p className="ow-wish planned"><CalendarDays aria-hidden/>{spoken(dayOf(b.reserved_at), today)}, {clock(b.reserved_at)}</p>
          {b.note && <p className="ow-note"><b>Ghi chú</b> {b.note}</p>}
          <TableDishes booking={b}/>
          <div className="ow-decide">
            <Button variant="outline" disabled={busy === b.id} onClick={() => void answer(b, 'cancelled')}><X/>Từ chối</Button>
            <Button disabled={busy === b.id} onClick={() => void answer(b, 'confirmed')}><Check/>Xác nhận</Button>
          </div>
        </article>
      ))}
      <div className="ow-week">
        <header>
          <Button variant="ghost" size="icon" aria-label="Tuần trước" onClick={() => setDate(shift(date, -7))}><ChevronLeft/></Button>
          <label><b>{spoken(date, today)}</b><input type="date" aria-label="Chọn ngày" value={date} onChange={(e) => e.target.value && setDate(e.target.value)}/></label>
          <Button variant="ghost" size="icon" aria-label="Tuần sau" onClick={() => setDate(shift(date, 7))}><ChevronRight/></Button>
        </header>
        <div role="group" aria-label="Ngày trong tuần">
          {week.map((day, i) => (
            <button type="button" key={day} aria-pressed={day === date} className={day === today ? 'today' : undefined} onClick={() => setDate(day)}
              aria-label={spoken(day, today) + ', ' + forDay(day).length + ' lượt đặt'}>
              <small>{WEEKDAYS[i]}</small><b>{Number(day.slice(8))}</b><i className={forDay(day).length ? 'some' : undefined}/>
            </button>
          ))}
        </div>
      </div>
      {list.length ? (
        <>
          <p className="ow-hint">{list.length} lượt đặt · {people(list)} khách</p>
          <ul className="ow-rows">
            {list.map((b) => (
              <li key={b.id}>
                <button type="button" onClick={() => setSelected(b.id)}>
                  <strong>{clock(b.reserved_at)}</strong>
                  <span><b>{b.name}</b><small>{b.party_size} khách{!!dishesOf(b) && ' · ' + dishesOf(b) + ' món'}{b.note && ' · ' + b.note}</small></span>
                  <Badge variant="secondary" className={'ow-tag ' + b.status}>{labels[b.status]}</Badge>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (shown.loaded || preview) && (
        <Empty className="ow-none"><EmptyHeader><EmptyMedia variant="icon"><CalendarCheck/></EmptyMedia><EmptyTitle>Chưa có ai đặt</EmptyTitle><EmptyDescription>{spoken(date, today)} chưa có lượt đặt bàn nào.</EmptyDescription></EmptyHeader></Empty>
      )}
      {detail && (
        <Sheet title={detail.name} description={spoken(dayOf(detail.reserved_at), today) + ', ' + clock(detail.reserved_at) + ' · ' + detail.party_size + ' khách · ' + labels[detail.status]} close={() => setSelected('')}>
          {detail.note && <p className="ow-note"><b>Ghi chú</b> {detail.note}</p>}
          <TableDishes booking={detail}/>
          <Button asChild variant="outline" className="ow-wide"><a href={'tel:' + detail.phone}><Phone/>{detail.phone}</a></Button>
          {detail.email && <Button asChild variant="outline" className="ow-wide"><a href={'mailto:' + detail.email}><Mail/>{detail.email}</a></Button>}
          <div className="ow-chips ow-chips-2" role="group" aria-label="Trạng thái">
            {(Object.entries(labels) as [Booking['status'], string][]).map(([status, label]) => (
              <button type="button" key={status} disabled={!!busy} aria-pressed={detail.status === status} onClick={() => detail.status !== status && void answer(detail, status)}>{label}</button>
            ))}
          </div>
        </Sheet>
      )}
      {editing && <BookingSettings value={settings.data} preview={preview} saved={settings.setData} close={() => setEditing(false)}/>}
    </section>
  );
}
