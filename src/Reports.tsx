import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';
import { berlinDate, useResource } from './Studio';
import { reportQuery, summarize } from './domain/report-contract';
import { money, previewOrders } from './admin-data';
type Report = ReturnType<typeof summarize>;
function csv(report: Report, from: string, to: string) {
  const rows = [
    ['Kỳ (Berlin)', 'Tổng số đơn', 'Doanh thu (cent)'],
    ...report.byPeriod.map((p) => [p.period, p.orders, p.revenueCents]),
    [],
    ['Món', 'Số lượng', 'Trước giảm giá (cent)'],
    ...report.topItems.map((p) => [p.name, p.qty, p.revenueCents]),
    [],
    ['Giờ', 'Số đơn'],
    ...report.byHour.map((p) => [p.hour, p.orders]),
    [],
    ['Trạng thái', 'Số đơn'],
    ...Object.entries(report.byStatus),
  ];
  const data = rows
    .map((row) =>
      row
        .map((val) => '"' + (/^\s*[=+@-]/.test(String(val)) ? "'" : '') + String(val).replaceAll('"', '""') + '"')
        .join(';'),
    )
    .join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + data], { type: 'text/csv;charset=utf-8' }));
  a.download = 'bao-cao-' + from + '-' + to + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
function Bars({ data, revenue = false }: { data: { label: string; value: number }[]; revenue?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={202}>
      <BarChart data={data} margin={{ left: 0, right: 12, top: 10 }}>
        <CartesianGrid vertical={false} strokeDasharray="4 4" />
        <XAxis dataKey="label" fontSize={11} minTickGap={22} axisLine={false} tickLine={false} />
        <YAxis width={42} fontSize={11} axisLine={false} tickLine={false} allowDecimals={revenue} />
        <Tooltip
          formatter={(v) => [revenue ? money(Number(v) * 100) : String(v), revenue ? 'Doanh thu' : 'Đơn hàng']}
        />
        <Bar dataKey="value" radius={[5, 5, 0, 0]} fill={revenue ? '#235543' : '#b17c2b'} maxBarSize={40} />
      </BarChart>
    </ResponsiveContainer>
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
      ? summarize(filter.data, previewOrders)
      : resource.loading || resource.error
        ? null
        : resource.data
    : null;
  const percent = (n: number) => n.toLocaleString('vi', { style: 'percent', maximumFractionDigits: 1 });
  return (
    <section className="studio">
      <div className="studio-row">
        <h1>Báo cáo</h1>
        <button className="primary" disabled={!r} onClick={() => r && csv(r, from, to)}>
          <Download size={15} />
          Xuất CSV
        </button>
      </div>
      <div className="panel">
        <div className="tools">
          {[1, 7, 30].map((d) => (
            <button
              key={d}
              aria-pressed={from === start(d) && to === today}
              onClick={() => {
                F(start(d));
                T(today);
              }}
            >
              {d === 1 ? 'Hôm nay' : d + ' ngày'}
            </button>
          ))}
          <small>Giờ Berlin</small>
        </div>
        <div className="fields">
          <label>
            Từ ngày
            <input type="date" value={from} onChange={(e) => F(e.target.value)} />
          </label>
          <label>
            Đến ngày
            <input type="date" value={to} onChange={(e) => T(e.target.value)} />
          </label>
          <label>
            Thống kê theo
            <select value={granularity} onChange={(e) => G(e.target.value)}>
              <option value="day">Ngày</option>
              <option value="week">Tuần</option>
              <option value="month">Tháng</option>
            </select>
          </label>
        </div>
      </div>
      {!filter.success ? (
        <p>Chọn khoảng thời gian hợp lệ, tối đa 366 ngày.</p>
      ) : !r ? (
        resource.error ? (
          <button onClick={resource.refresh}>Tải lại báo cáo</button>
        ) : (
          <p>Đang tải…</p>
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
              <div className="panel" key={label}>
                <small>{label}</small>
                <strong style={{ fontSize: 21 }}>{value}</strong>
              </div>
            ))}
          </div>
          <div className="panel">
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
          </div>
          <div className="fields">
            <div className="panel">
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
            </div>
            <div className="panel">
              <h2>Đơn hàng theo giờ</h2>
              <Bars data={r.byHour.map((p) => ({ label: p.hour + 'h', value: p.orders }))} />
            </div>
          </div>
          <div className="tools">
            <span className="pill">
              {r.reservations.total} lượt đặt bàn · {r.reservations.confirmed} đã xác nhận
            </span>
            <span className="pill">{r.forms.new} liên hệ mới</span>
          </div>
        </>
      )}
    </section>
  );
}
