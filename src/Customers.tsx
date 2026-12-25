import { useEffect, useState } from 'react';
import { Download, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDelete } from '@/components/ConfirmDelete';
import { RowButton } from '@/components/RowButton';
import { SearchField } from '@/components/SearchField';
import { Sheet } from '@/components/Sheet';
import { api, ApiFailure } from '@/lib/api';
import { downloadCsv } from '@/lib/csv';
import { formError } from '@/lib/feedback';
import { dayAndTime, dayOf, money } from './admin-data';

type Customer = { phone: string; name: string; last_at: string; orders: number; total_cents: number; bookings: number };

const PAGE = 40;
const DAY = 86_400_000;
const SORTS = [
  ['Mới nhất', (a, b) => Date.parse(b.last_at) - Date.parse(a.last_at)],
  ['Nhiều đơn', (a, b) => b.orders - a.orders],
  ['Chi nhiều', (a, b) => b.total_cents - a.total_cents],
] as [string, (a: Customer, b: Customer) => number][];
const folded = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd');
const digits = (value: string) => value.replace(/\D/g, '');
const shortDay = (at: string) => { const [year, month, day] = dayOf(at).split('-'); return `${day}.${month}.${year}`; };
const visits = ({ orders, bookings }: Customer) => [orders > 0 && orders + ' đơn', bookings > 0 && bookings + ' lần đặt bàn'].filter(Boolean).join(' · ') || 'chưa có đơn nào xong';

const sample = ([name, orders, bookings, days]: [string, number, number, number], i: number): Customer =>
  ({ name, phone: '0151 000000' + i, orders, bookings, total_cents: orders * 2350, last_at: new Date(Date.now() - days * DAY).toISOString() });
const SAMPLES = ([['Lan', 12, 1, 0], ['Schneider', 5, 0, 2], ['Familie Weber', 0, 3, 5], ['Minh', 2, 0, 9]] as [string, number, number, number][]).map(sample);

/** Everybody who has ordered or booked, by phone number. Nothing is kept for this list: it is read from the orders. */
export function Customers({ preview }: { preview: boolean }) {
  const [all, setAll] = useState<Customer[] | null>(preview ? SAMPLES : null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState(0);
  const [shown, setShown] = useState(PAGE);
  const [picked, setPicked] = useState<Customer | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (preview) return;
    let live = true;
    api<Customer[]>('admin-customers')
      .then((list) => { if (live) setAll(list); })
      .catch((e: Error) => { if (live) { formError(e.message); setAll([]); } });
    return () => { live = false; };
  }, [preview]);

  if (!all) return <Skeleton role="status" aria-label="Đang tải danh sách khách" className="h-64 rounded-2xl"/>;
  const term = folded(query.trim()), number = digits(query);
  const found = all.filter((x) => folded(x.name).includes(term) || (number.length > 2 && digits(x.phone).includes(number))).sort(SORTS[sort][1]);
  const forget = async (customer: Customer) => {
    setBusy(true);
    try {
      if (!preview) await api('admin-customers', 'DELETE', { phone: customer.phone });
      setAll(all.filter((x) => x !== customer));
      setPicked(null);
      toast.success('Đã xóa thông tin của khách.');
    } catch (e) {
      formError(e instanceof ApiFailure && e.reason === 'open' ? 'Khách còn đơn hoặc bàn đang chờ. Xong rồi hãy xóa.' : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const save = () => downloadCsv('khach-' + dayOf(Date.now()), [
    ['Tên', 'SĐT', 'Số đơn', 'Tổng (EUR)', 'Đặt bàn', 'Lần cuối'],
    ...found.map((x) => [x.name, x.phone, x.orders, (x.total_cents / 100).toFixed(2).replace('.', ','), x.bookings, shortDay(x.last_at)]),
  ]);
  return (
    <div className="ow-soldout">
      <div className="ow-page-title"><h1>Khách hàng</h1><p>Gom theo số điện thoại, từ đơn và đặt bàn.</p></div>
      {!all.length ? <p className="ow-all-done">Chưa có khách nào.</p> : (
        <>
          <div className="ow-tools">
            <SearchField className="ow-search" placeholder="Tìm tên hoặc số điện thoại" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}/>
            <Button variant="outline" size="icon" aria-label="Xuất CSV" title="Xuất CSV" disabled={!found.length} onClick={save}><Download/></Button>
          </div>
          <div className="ow-scroll-chips" role="group" aria-label="Sắp xếp">
            {SORTS.map(([name], i) => <RowButton key={name} aria-pressed={sort === i} onClick={() => setSort(i)}>{name}</RowButton>)}
          </div>
          {found.length > 0 ? (
            <ul className="ow-rows">
              {found.slice(0, shown).map((x) => (
                <li key={x.phone}>
                  <RowButton onClick={() => setPicked(x)}>
                    <span><b>{x.name || x.phone}</b><small>{visits(x)}</small></span>
                    <span className="ow-sum"><b>{x.total_cents > 0 ? money(x.total_cents) : '–'}</b><small>{shortDay(x.last_at)}</small></span>
                  </RowButton>
                </li>
              ))}
            </ul>
          ) : <p className="ow-hint">Không có khách nào khớp.</p>}
          {found.length > shown && <Button variant="outline" className="ow-wide" onClick={() => setShown(shown + PAGE)}>Xem thêm ({found.length - shown} khách)</Button>}
          <p className="ow-tip">Số điện thoại chỉ để lo cho đơn. Muốn nhắn quảng cáo, ở Đức phải được khách đồng ý trước.</p>
        </>
      )}
      {picked && (
        <Sheet title={picked.name || 'Khách'} close={() => { if (!busy) setPicked(null); }}>
          <Button asChild className="ow-wide"><a href={'tel:' + picked.phone.replace(/[^+\d]/g, '')}><Phone/>{picked.phone}</a></Button>
          <dl className="ow-facts">
            <div><dt>Đơn đã đặt</dt><dd>{picked.orders}</dd></div>
            {picked.orders > 0 && <div><dt>Trung bình một đơn</dt><dd>{money(picked.total_cents / picked.orders)}</dd></div>}
            {picked.bookings > 0 && <div><dt>Đặt bàn</dt><dd>{picked.bookings} lần</dd></div>}
            <div><dt>Lần cuối</dt><dd>{dayAndTime(picked.last_at)}</dd></div>
            <div className="total"><dt>Tổng đã chi</dt><dd>{money(picked.total_cents)}</dd></div>
          </dl>
          <ConfirmDelete title="Xóa thông tin của khách này?" description="Tên, số điện thoại, địa chỉ và ghi chú biến mất khỏi mọi đơn và lần đặt bàn. Món và doanh thu vẫn còn. Không lấy lại được."
            onConfirm={() => void forget(picked)}>
            <Button variant="ghost" className="ow-wide danger" disabled={busy}>Xóa thông tin khách</Button>
          </ConfirmDelete>
        </Sheet>
      )}
    </div>
  );
}
