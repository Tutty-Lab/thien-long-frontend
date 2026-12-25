import {ChartContainer,ChartTooltip,ChartTooltipContent} from '@/components/ui/chart';
import {Skeleton} from '@/components/ui/skeleton';
import {Badge} from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { NativeSelectOption } from '@/components/ui/native-select';
import { useState, type CSSProperties } from 'react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';
import { berlinDate, useResource } from './Studio';
import { downloadCsv } from '@/lib/csv';
import { reportQuery, summarize } from './domain/report-contract';
import { money, previewOrders } from './admin-data';
type Report = ReturnType<typeof summarize>;

const STEPS = [
  ['menu', 'Mở thực đơn'],
  ['basket', 'Chọn món'],
  ['checkout', 'Tới thanh toán'],
  ['order', 'Đặt xong'],
] as const;
const percent = (n: number, digits = 1) => n.toLocaleString('vi', { style: 'percent', maximumFractionDigits: digits });

function save(report: Report, from: string, to: string) {
  downloadCsv('bao-cao-' + from + '-' + to, [
    ['Kỳ (Berlin)', 'Tổng số đơn', 'Doanh thu (cent)'],
    ...report.byPeriod.map((p) => [p.period, p.orders, p.revenueCents]),
    [],
    ['Trang đặt món', 'Lượt'],
    ...STEPS.map(([step, label]) => [label, report.path[step]]),
    [],
    ['Món', 'Số lượng', 'Trước giảm giá (cent)'],
    ...report.topItems.map((p) => [p.name, p.qty, p.revenueCents]),
    [],
    ['Giờ', 'Số đơn'],
    ...report.byHour.map((p) => [p.hour, p.orders]),
    [],
    ['Trạng thái', 'Số đơn'],
    ...Object.entries(report.byStatus),
  ]);
}

/** How many of those who open the ordering page go on to order, and where the others leave. */
function Path({ path, from }: { path: Report['path']; from: string }) {
  const { since } = path;
  return (
    <Card className="panel">
      <h2>Trang đặt món</h2>
      <small>Bao nhiêu lượt mở trang thành đơn.{since && since > from && ' Đếm từ ngày ' + since.split('-').reverse().slice(0, 2).join('/') + '.'}</small>
      {path.menu ? (
        <ol className="report-path">
          {STEPS.map(([step, label]) => {
            const share = path[step] / path.menu;
            return (
              <li key={step}>
                <span>{label}</span>
                <b>{path[step].toLocaleString('vi')}</b>
                <small>{percent(share, 0)}</small>
                <i style={{ '--share': Math.min(1, share) } as CSSProperties}/>
              </li>
            );
          })}
        </ol>
      ) : <p>Chưa có lượt nào trong kỳ này.</p>}
    </Card>
  );
}

function Bars({ data, revenue = false }: { data: { label: string; value: number }[]; revenue?: boolean }) {
  return (
    <ChartContainer className="aspect-auto h-[202px] w-full" config={{value:{label:revenue?"Doanh thu":"Đơn hàng",color:revenue?"var(--primary)":"#8c6b5c"}}}>
      <BarChart data={data} margin={{ left: 0, right: 12, top: 10 }}>
        <CartesianGrid vertical={false} strokeDasharray="4 4" />
        <XAxis dataKey="label" fontSize={12} minTickGap={22} axisLine={false} tickLine={false} />
        <YAxis width={42} fontSize={12} axisLine={false} tickLine={false} allowDecimals={revenue} />
        <ChartTooltip content={<ChartTooltipContent formatter={v=><strong>{revenue ? money(Number(v)*100) : String(v)+" đơn"}</strong>}/>}/>
        <Bar dataKey="value" radius={[5, 5, 0, 0]} fill="var(--color-value)" isAnimationActive={false} maxBarSize={40} />
      </BarChart>
    </ChartContainer>
  );
}
export function Reports({ preview }: { preview: boolean }) {
  const today = berlinDate(),
    start = (days: number) => new Date(Date.parse(today) - (days - 1) * 86400000).toISOString().slice(0, 10);
  const [from, F] = useState(start(7)),
    [to, T] = useState(today),
    [granularity, G] = useState('day');
  const filter = reportQuery.safeParse({ from, to, granularity });
  const args = new URLSearchParams({ from, to, granularity });
  const resource = useResource<Report | null>('admin-report&' + args, preview || !filter.success, null);
  const r = filter.success
    ? preview
      ? summarize(filter.data, previewOrders, undefined, undefined, { since: null, menu: 148, basket: 61, checkout: 34, order: 29 })
      : resource.loading || resource.error
        ? null
        : resource.data
    : null;
  return (
    <section className="studio">
      <div className="studio-row">
        <h1>Báo cáo</h1>
        <Button className="primary" disabled={!r} onClick={() => r && save(r, from, to)}>
          <Download size={15} />
          Xuất CSV
        </Button>
      </div>
      <Card className="panel">
        <div className="tools">
          {[1, 7, 30].map((d) => (
            <Button variant="outline"
              key={d}
              aria-pressed={from === start(d) && to === today}
              onClick={() => {
                F(start(d));
                T(today);
              }}
            >
              {d === 1 ? 'Hôm nay' : d + ' ngày'}
            </Button>
          ))}
          <small>Giờ Berlin</small>
        </div>
        <div className="fields report-dates">
          <Label>
            Từ ngày
            <Input type="date" value={from} onChange={(e) => F(e.target.value)} />
          </Label>
          <Label>
            Đến ngày
            <Input type="date" value={to} onChange={(e) => T(e.target.value)} />
          </Label>
          <Label>
            Thống kê theo
            <NativeSelect value={granularity} onChange={(e) => G(e.target.value)}>
              <NativeSelectOption value="day">Ngày</NativeSelectOption>
              <NativeSelectOption value="week">Tuần</NativeSelectOption>
              <NativeSelectOption value="month">Tháng</NativeSelectOption>
            </NativeSelect>
          </Label>
        </div>
      </Card>
      {!filter.success ? (
        <p>Chọn khoảng thời gian hợp lệ, tối đa 366 ngày.</p>
      ) : !r ? (
        resource.error ? (
          <Button variant="outline" onClick={resource.refresh}>Tải lại báo cáo</Button>
        ) : (
          <Skeleton className="h-32" role="status" aria-label="Đang tải báo cáo"/>
        )
      ) : (
        <>
          <div className="fields report-kpis">
            {[
              ['Doanh thu', money(r.revenueCents)],
              ['Tổng số đơn', r.orderCount],
              ['Trung bình mỗi đơn', money(r.avgOrderCents)],
              ['Hoàn tất', percent(r.completionRate)],
              ['Đã hủy', percent(r.cancelRate)],
            ].map(([label, value]) => (
              <Card className="panel" key={label}>
                <small>{label}</small>
                <strong style={{ fontSize: 21 }}>{value}</strong>
              </Card>
            ))}
          </div>
          <Card className="panel">
            <h2>Doanh thu (€)</h2>
            <small>
              Đơn đã hoàn tất, sau giảm giá.{granularity === 'week' ? ' Tuần bắt đầu từ thứ Hai.' : ''}
            </small>
            <Bars
              revenue
              data={r.byPeriod.map((p) => ({
                label: p.period.split('-').reverse().slice(0, 2).join('/'),
                value: p.revenueCents / 100,
              }))}
            />
          </Card>
          <div className="fields report-cards">
            <Path path={r.path} from={from}/>
            <Card className="panel">
              <h2>Món bán chạy</h2>
              <small>Số lượng · Trước giảm giá</small>
              {r.topItems.map((i) => (
                <div className="studio-row" key={i.id}>
                  <span>
                    {i.qty} × {i.name}
                  </span>
                  <strong>{money(i.revenueCents)}</strong>
                </div>
              ))}
              {!r.topItems.length && <p>Chưa có món bán ra.</p>}
            </Card>
            <Card className="panel">
              <h2>Đơn hàng theo giờ</h2>
              <Bars data={r.byHour.map((p) => ({ label: p.hour + 'h', value: p.orders }))} />
            </Card>
          </div>
          <div className="tools">
            <Badge variant="secondary" className="whitespace-normal">
              {r.reservations.total} lượt đặt bàn · {r.reservations.confirmed} đã xác nhận
            </Badge>
            <Badge variant="secondary" className="whitespace-normal">{r.forms.new} liên hệ mới</Badge>
          </div>
        </>
      )}
    </section>
  );
}
