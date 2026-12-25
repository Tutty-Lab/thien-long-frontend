import { useEffect, useState, type ReactNode } from 'react';
import { CalendarX, ImagePlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { DeliveryAreas } from '@/components/DeliveryAreas';
import { WeekHours, type Windows } from '@/components/WeekHours';
import { clearFormError, formError } from '@/lib/feedback';
import { api } from '@/lib/api';
import { restaurantInput } from './domain/admin-contracts';
import { uploadAsset } from './MediaLibrary';
import type { DeliveryArea } from './lib/delivery';
import type { ShopState } from './lib/shop';

type Holiday = { from: string; to: string; note: string };
type Settings = {
  name: string;
  address: string;
  phone: string;
  preparation_minutes: number;
  acceptSchedule: Windows[] | null;
  holidays: Holiday[];
  orderAhead: number;
  autoAccept: boolean;
  answerMinutes: number;
  logo: string;
  accent: string;
  tableOrders: boolean;
  language: string;
  delivery: boolean;
  deliveryAreas: DeliveryArea[];
};

const AHEAD: [days: number, label: string][] = [
  [0, 'Không, chỉ nhận đơn lấy ngay'],
  [1, 'Có, trong hôm nay'],
  [2, 'Có, tới ngày mai'],
  [3, 'Có, trước 3 ngày'],
  [7, 'Có, trước 7 ngày'],
  [14, 'Có, trước 14 ngày'],
];
const UNANSWERED: [minutes: number, label: string][] = [
  [15, 'Hủy và báo khách sau 15 phút'],
  [30, 'Hủy và báo khách sau 30 phút'],
  [0, 'Để khách chờ'],
];
const LANGUAGES = { de: 'Tiếng Đức', vi: 'Tiếng Việt', en: 'Tiếng Anh' };
const TERRACOTTA = '#c0532e';

const sample: Settings = {
  name: 'Quán mẫu', address: 'Musterstraße 1, 12345 Musterstadt', phone: '', preparation_minutes: 20,
  acceptSchedule: Array.from({ length: 7 }, (_, i): Windows => (i === 1 ? [] : [['11:00', '15:00'], ['17:00', '22:00']])),
  holidays: [], orderAhead: 1, autoAccept: false, answerMinutes: 15, logo: '', accent: '', tableOrders: true, language: 'de',
  delivery: true, deliveryAreas: [{ zip: '12345', place: 'Musterstadt', feeCents: 200, minOrderCents: 1500, freeFromCents: 4000, minutes: 15 }],
};

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="ow-panel">
      <h2>{title}</h2>
      {hint && <p className="ow-hint">{hint}</p>}
      {children}
    </section>
  );
}
export function Toggle({ title, hint, checked, change }: { title: string; hint: string; checked: boolean; change: (on: boolean) => void }) {
  return (
    <label className="ow-toggle">
      <span><b>{title}</b><small>{hint}</small></span>
      <Switch checked={checked} onCheckedChange={change} aria-label={title}/>
    </label>
  );
}

/** Everything about the shop itself. What changes during a service (pause, sold out) has its own place up front. */
export function AdminSettings({ preview, onSaved }: { preview: boolean; onSaved: (shop: ShopState) => void }) {
  const [value, setValue] = useState<Settings | null>(preview ? sample : null);
  const [saved, setSaved] = useState(preview ? JSON.stringify(sample) : '');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (preview) return;
    let live = true;
    api<Settings>('admin-settings').then((answer) => {
      if (!live) return;
      const x = { ...answer, delivery: answer.delivery ?? false, deliveryAreas: answer.deliveryAreas ?? [] };
      setValue(x);
      setSaved(JSON.stringify(x));
    }).catch((e: Error) => formError(e.message));
    return () => { live = false; };
  }, [preview]);
  if (!value) return <Skeleton role="status" aria-label="Đang tải cài đặt" className="h-96 rounded-2xl"/>;
  const set = (next: Partial<Settings>) => setValue({ ...value, ...next });
  const changed = JSON.stringify(value) !== saved;
  const setHoliday = (at: number, next: Partial<Holiday>) =>
    set({ holidays: value.holidays.map((h, i) => (i === at ? { ...h, ...next } : h)) });
  const save = async () => {
    // Sent without `accepting`: the switch lives on the order page and may have moved meanwhile.
    const { name, address, phone, preparation_minutes, acceptSchedule, holidays, orderAhead, autoAccept, answerMinutes, logo, accent, tableOrders, language, delivery, deliveryAreas } = value;
    if (delivery && !deliveryAreas.length) return formError('Giao tận nơi: thêm ít nhất một khu vực giao.');
    const parsed = restaurantInput.safeParse({
      name, address, phone, preparation_minutes, acceptSchedule, orderAhead, autoAccept, answerMinutes, logo, accent, tableOrders, language, deliveryAreas,
      // Drivers are also sent home from the order page, maybe since this page was opened.
      ...(delivery !== (JSON.parse(saved) as Settings).delivery && { delivery }),
      holidays: holidays.map((h) => ({ ...h, to: h.to || h.from })),
    });
    if (!parsed.success) {
      const field = String(parsed.error.issues[0].path[0]);
      return formError(({
        name: 'Tên nhà hàng cần từ 2 ký tự.', address: 'Nhập địa chỉ nhận món.', acceptSchedule: 'Giờ nhận đơn: giờ kết thúc phải sau giờ bắt đầu.',
        holidays: 'Ngày nghỉ: chọn đủ ngày, ngày cuối không được trước ngày đầu.', preparation_minutes: 'Thời gian chuẩn bị từ 5 đến 180 phút.',
      } as Record<string, string>)[field] ?? 'Kiểm tra lại thông tin vừa nhập.');
    }
    setBusy(true);
    clearFormError();
    try {
      if (!preview) {
        await api('admin-settings', 'PUT', parsed.data);
        onSaved(await api<ShopState>('restaurant'));
      }
      setSaved(JSON.stringify(value));
      toast.success(preview ? 'Bản xem mẫu, không lưu.' : 'Đã lưu cài đặt.');
    } catch (e) {
      formError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const upload = async (file: File) => {
    setBusy(true);
    try {
      set({ logo: await uploadAsset(file, preview) });
    } catch (e) {
      formError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const timed = value.acceptSchedule?.some((day) => day.length) ?? false;
  return (
    <form className="ow-settings" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <Group title="Nhận đơn">
        <Toggle title="Tự nhận đơn" hint="Đơn mới vào thẳng bếp, bạn không cần bấm Nhận." checked={value.autoAccept} change={(autoAccept) => set({ autoAccept })}/>
        {!value.autoAccept && <Label className="ow-field">
          Đơn không ai nhận
          <NativeSelect value={value.answerMinutes} onChange={(e) => set({ answerMinutes: Number(e.target.value) })}>
            {UNANSWERED.map(([minutes, label]) => <NativeSelectOption key={minutes} value={minutes}>{label}</NativeSelectOption>)}
          </NativeSelect>
          <small>Trong lúc đó máy của tiệm vẫn kêu.</small>
        </Label>}
        <Toggle title="Gọi món tại bàn" hint="Khách quét mã QR trên bàn rồi gọi món bằng điện thoại." checked={value.tableOrders} change={(tableOrders) => set({ tableOrders })}/>
        <Label className="ow-field">
          Thời gian chuẩn bị (phút)
          <Input type="number" inputMode="numeric" required min={5} max={180} value={value.preparation_minutes || ''} onChange={(e) => set({ preparation_minutes: Number(e.target.value) })}/>
        </Label>
        <Label className="ow-field">
          Khách được hẹn giờ lấy?
          <NativeSelect value={value.orderAhead} onChange={(e) => set({ orderAhead: Number(e.target.value) })}>
            {AHEAD.map(([days, label]) => <NativeSelectOption key={days} value={days}>{label}</NativeSelectOption>)}
          </NativeSelect>
        </Label>
        {value.orderAhead > 0 && !timed && <p className="ow-hint warn">Đặt giờ nhận đơn bên dưới thì khách mới chọn được giờ hẹn.</p>}
        <Toggle title="Chỉ nhận trong giờ" hint="Giờ Đức. Tắt thì nhận đơn cả ngày." checked={!!value.acceptSchedule}
          change={(on) => set({ acceptSchedule: on ? Array.from({ length: 7 }, (): Windows => [['11:00', '15:00'], ['17:00', '22:00']]) : null })}/>
        {value.acceptSchedule && <WeekHours schedule={value.acceptSchedule} change={(acceptSchedule) => set({ acceptSchedule })}/>}
      </Group>
      <Group title="Giao tận nơi" hint="Người của tiệm tự đi giao, khách trả tiền mặt khi nhận món.">
        <Toggle title="Nhận đơn giao tận nơi" hint="Khách chọn khi đặt món. Tắt thì khách chỉ tự đến lấy." checked={value.delivery} change={(delivery) => set({ delivery })}/>
        {(value.delivery || value.deliveryAreas.length > 0) && <DeliveryAreas areas={value.deliveryAreas} change={(deliveryAreas) => set({ deliveryAreas })}/>}
      </Group>
      <Group title="Ngày nghỉ" hint="Những ngày này không nhận đơn và không nhận đặt bàn.">
        {value.holidays.map((h, i) => (
          <div className="ow-holiday" key={i}>
            <Label className="ow-field">Từ ngày<Input type="date" required value={h.from} onChange={(e) => setHoliday(i, { from: e.target.value, to: h.to < e.target.value ? e.target.value : h.to })}/></Label>
            <Label className="ow-field">Đến hết ngày<Input type="date" required min={h.from} value={h.to} onChange={(e) => setHoliday(i, { to: e.target.value })}/></Label>
            <Button type="button" variant="ghost" size="icon" aria-label="Xóa ngày nghỉ" onClick={() => set({ holidays: value.holidays.filter((_, k) => k !== i) })}><X/></Button>
          </div>
        ))}
        <Button type="button" variant="outline" disabled={value.holidays.length >= 40} onClick={() => set({ holidays: [...value.holidays, { from: '', to: '', note: '' }] })}><CalendarX/>Thêm ngày nghỉ</Button>
      </Group>
      <Group title="Thông tin tiệm">
        <Label className="ow-field">Tên nhà hàng<Input required minLength={2} maxLength={120} value={value.name} onChange={(e) => set({ name: e.target.value })}/></Label>
        <Label className="ow-field">Địa chỉ nhận món<Input required minLength={3} maxLength={300} value={value.address} onChange={(e) => set({ address: e.target.value })}/></Label>
        <Label className="ow-field">Số điện thoại<Input type="tel" maxLength={40} value={value.phone} onChange={(e) => set({ phone: e.target.value })}/></Label>
        <Label className="ow-field">
          Ngôn ngữ trang đặt món
          <NativeSelect value={value.language} onChange={(e) => set({ language: e.target.value })}>
            {Object.entries(LANGUAGES).map(([code, label]) => <NativeSelectOption key={code} value={code}>{label}</NativeSelectOption>)}
          </NativeSelect>
          <small>Khách vẫn tự đổi được.</small>
        </Label>
        <div className="ow-brand-row">
          <Label className="ow-logo">
            {value.logo ? <img src={value.logo} alt="Logo hiện tại"/> : <ImagePlus aria-hidden/>}
            <span>{value.logo ? 'Đổi logo' : 'Thêm logo'}</span>
            <Input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void upload(file); }}/>
          </Label>
          {value.logo && <Button type="button" variant="ghost" size="sm" onClick={() => set({ logo: '' })}>Bỏ logo</Button>}
        </div>
        <div className="ow-brand-row">
          <Label className="ow-color">
            <input type="color" value={value.accent || TERRACOTTA} onChange={(e) => set({ accent: e.target.value })}/>
            <span>Màu trang đặt món</span>
          </Label>
          {value.accent && <Button type="button" variant="ghost" size="sm" onClick={() => set({ accent: '' })}>Về đỏ nung</Button>}
        </div>
      </Group>
      {changed && <div className="ow-save"><Button disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu cài đặt'}</Button></div>}
    </form>
  );
}
