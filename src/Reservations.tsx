import { EmptyList } from '@/components/EmptyList';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { NativeSelectOption } from '@/components/ui/native-select';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { useState } from 'react';
import { api, berlinDate, berlinTime, useAction, useResource } from './Studio';
import { settingsInput, type Settings, type Booking } from './domain/reservations-contract';
const labels = {
  pending: 'Chờ duyệt',
  confirmed: 'Đã xác nhận',
  seated: 'Đã ngồi',
  cancelled: 'Đã hủy',
  no_show: 'Không đến',
};
const statuses = Object.entries(labels);
export function Reservations({ preview, onChange }: { preview: boolean; onChange: () => void }) {
  const [date, day] = useState(berlinDate()),
    [filter, select] = useState(''),
    { busy, run } = useAction();
  const [week, toggle] = useState(false);
  const first = Date.parse(date) - ((new Date(date).getUTCDay() + 6) % 7) * 86400000;
  const dates = Array.from({ length: 7 }, (_, i) => new Date(first + i * 86400000).toISOString().slice(0, 10));
  const { data, set, refresh, loading } = useResource<Booking[]>(
    'admin-reservations&from=' + (week ? dates[0] : date) + '&to=' + (week ? dates[6] : date),
    preview,
    preview
      ? [
          {
            id: 'demo',
            key: 'demo',
            name: 'Khách minh họa',
            party_size: 4,
            phone: '—',
            status: 'pending',
            note: 'Bàn gần cửa sổ',
            reserved_at: new Date().toISOString(),
          },
        ]
      : [],
  );
  const matching = data.filter((b) => !filter || b.status === filter);
  const forDay = (d: string) => matching.filter((b) => berlinDate(new Date(b.reserved_at)) === d);
  const list = forDay(date);
  return (
    <section className="studio">
      <div className="studio-row">
        <h1>Đặt bàn</h1>
        <div className="tools">
          <Input
            type="date"
            aria-label="Ngày đặt bàn"
            value={date}
            onChange={(e) => e.target.value && day(e.target.value)}
          />
          <NativeSelect aria-label="Trạng thái đặt bàn" value={filter} onChange={(e) => select(e.target.value)}>
            <NativeSelectOption value="">Tất cả trạng thái</NativeSelectOption>
            {statuses.map(([s, l]) => (
              <NativeSelectOption key={s} value={s}>
                {l}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <Button variant="outline" onClick={refresh}>Cập nhật</Button>
        </div>
      </div>
      <div className="tools">
        <Button variant="outline" aria-pressed={!week} onClick={() => toggle(false)}>
          Theo ngày
        </Button>
        <Button variant="outline" aria-pressed={week} onClick={() => toggle(true)}>
          Lịch tuần
        </Button>
      </div>
      {week && (
        <div className="booking-week">
          {dates.map((d, i) => (
            <Button variant="outline" key={d} aria-pressed={d === date} onClick={() => day(d)}>
              <span>{i === 6 ? 'CN' : 'T' + (i + 2)}</span>
              <b>{Number(d.slice(-2))}</b>
              <small>{forDay(d).length}</small>
            </Button>
          ))}
        </div>
      )}
      <Card className="panel">
        <div className="studio-row">
          <h2>
            {list.length} lượt đặt · {list.reduce((n, x) => n + x.party_size, 0)} khách
          </h2>
          <small>Giờ Berlin</small>
        </div>
        {!list.length && <EmptyList loading={loading}>Chưa có lượt đặt phù hợp</EmptyList>}
        {list.map((b) => (
          <Collapsible key={b.id}>
            <CollapsibleTrigger asChild><Button type="button" variant="ghost" className="studio-row h-auto w-full rounded-lg px-2 py-3 text-left whitespace-normal">
              <strong className="flex-1 basis-36 wrap-anywhere">
                {berlinTime(b.reserved_at).split(' ')[0]} · {b.name} · {b.party_size} khách
              </strong>
              <Badge variant="secondary">{labels[b.status]}</Badge>
            </Button></CollapsibleTrigger>
            <CollapsibleContent>
            <div className="stack">
              {!preview && <a href={'tel:' + b.phone}>{b.phone}</a>}
              {b.email && <a href={'mailto:' + b.email}>{b.email}</a>}
              <p>{b.note}</p>
              <div className="tools">
                {statuses.map(([s, l]) => (
                  <Button variant="outline"
                    key={s}
                    disabled={busy || b.status === s}
                    onClick={() =>
                      run(async () => {
                        if (preview)
                          set(data.map((x) => (x.id === b.id ? { ...x, status: s as Booking['status'] } : x)));
                        else {
                          await api('admin-reservations&id=' + b.id, 'PATCH', { status: s });
                          refresh();
                          onChange();
                        }
                      })
                    }
                  >
                    {s === 'cancelled' ? 'Từ chối / Hủy' : l}
                  </Button>
                ))}
              </div>
            </div>
          </CollapsibleContent>
          </Collapsible>
        ))}
      </Card>
    </section>
  );
}
const defaults: Settings = {
  reservations_enabled: false,
  slot_minutes: 30,
  max_party: 10,
  lead_minutes: 60,
  window_days: 30,
  capacity_per_slot: null,
  schedule: Array.from({ length: 7 }, () => []),
};
export function BookingSettings({ preview }: { preview: boolean }) {
  const { data: s, set, loading, error, refresh } = useResource('admin-reservation-settings', preview, defaults);
  const { busy, run } = useAction();
  const numeric = {
    slot_minutes: 'Bước giờ (phút)',
    max_party: 'Khách tối đa mỗi bàn',
    lead_minutes: 'Đặt trước (phút)',
    window_days: 'Đặt xa nhất (ngày)',
    capacity_per_slot: 'Khách mỗi khung (trống = không giới hạn)',
  };
  function update(i: number, windows: [string, string][]) {
    set({ ...s, schedule: s.schedule.map((d, k) => (i === k ? windows : d)) });
  }
  if (error) return <Button variant="outline" onClick={refresh}>Tải lại lịch đặt bàn</Button>;
  return (
    <div className="studio">
      <section className="panel">
        <h2>Đặt bàn trực tuyến</h2>
        <Label className="check">
          <Checkbox
            checked={s.reservations_enabled}
            onCheckedChange={checked => set({ ...s, reservations_enabled: (checked === true) })}
          />
          Nhận yêu cầu đặt bàn
        </Label>
        <div className="fields">
          {Object.entries(numeric).map(([k, label]) => (
            <Label key={k}>
              {label}
              <Input
                type="number"
                value={String(s[k as keyof Settings] ?? '')}
                onChange={(e) =>
                  set({
                    ...s,
                    [k]: e.target.value === '' && k === 'capacity_per_slot' ? null : Number(e.target.value),
                  })
                }
              />
            </Label>
          ))}
        </div>
        <strong>Giờ nhận đặt bàn · Berlin</strong>
        {s.schedule.map((windows, i) => (
          <div key={i} className="studio-row">
            <b>{i === 6 ? 'CN' : 'T' + (i + 2)}</b>
            {windows.map(([a, b], j) => (
              <div key={j} className="tools">
                {[a, b].map((v, k) => (
                  <Input
                    key={k}
                    type="time"
                    aria-label={k ? 'Đến' : 'Từ'}
                    value={v}
                    onChange={(e) =>
                      update(
                        i,
                        windows.map((w, n) => (j === n ? (k ? [a, e.target.value] : [e.target.value, b]) : w)),
                      )
                    }
                  />
                ))}
                <Button variant="outline"
                  onClick={() =>
                    update(
                      i,
                      windows.filter((_, n) => j !== n),
                    )
                  }
                >
                  Bỏ
                </Button>
              </div>
            ))}
            <Button variant="outline" disabled={windows.length >= 4} onClick={() => update(i, [...windows, ['11:00', '15:00']])}>
              + Khung giờ
            </Button>
          </div>
        ))}
        <Button
          className="primary"
          disabled={loading || busy}
          onClick={() =>
            run(
              async () => {
                if (!settingsInput.safeParse(s).success)
                  throw Error(
                    'Kiểm tra giới hạn, giờ bắt đầu và giờ kết thúc. Khi bật, cần ít nhất một khung giờ.',
                  );
                if (!preview) await api('admin-reservation-settings', 'PUT', s);
              },
              preview ? 'Đã cập nhật bản xem thử' : 'Đã lưu lịch đặt bàn',
            )
          }
        >
          Lưu lịch đặt bàn
        </Button>
      </section>
    </div>
  );
}
