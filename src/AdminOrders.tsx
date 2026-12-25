import { useEffect, useState, type ReactNode } from 'react';
import { Bike, Check, ChevronRight, ClipboardList, Download, MapPin, Phone, Printer, Timer, X } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SearchField } from '@/components/SearchField';
import { RowButton } from '@/components/RowButton';
import { Sheet } from '@/components/Sheet';
import { downloadCsv } from '@/lib/csv';
import { formError } from '@/lib/feedback';
import { useNow } from '@/lib/live';
import { printTickets, ticketOf } from '@/lib/print-ticket';
import { api, ApiFailure } from '@/lib/api';
import { phoneHref, routeHref } from '@/lib/shop';
import {
  ago, arrivesAt, clock, dayAndTime, dayOf, dishCount, isDelivery, MISSED, money, orderLabel, orderNo, refusals, refusalText, span, statusLabels, statusText, when,
  type Order,
} from './admin-data';

type Change = { status?: string; minutes?: number; reason?: string; /** The driver has left with it. */ left?: true };
type Act = (order: Order, change: Change, done: string) => Promise<boolean>;

const MINUTE = 60_000;
/** A guest looks at the page waiting for an answer; after this long the card turns red. */
const PATIENCE = 5 * MINUTE;
const PAGE = 12;

const folded = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd');

function Status({ order }: { order: Order }) {
  return <Badge variant="secondary" className={'ad-badge ad-' + order.status.toLowerCase()}><i/>{order.cancel_reason === MISSED ? 'Lỡ đơn' : statusText(order)}</Badge>;
}

export function Dishes({ order, prices = false }: { order: Pick<Order, 'items' | 'note'>; prices?: boolean }) {
  return (
    <>
      <ul className="ow-dishes">
        {order.items.map((x, i) => (
          <li key={i}>
            <b>{x.quantity}×</b>
            <div>
              {x.name}
              {!!x.options?.length && <small>{x.options.map((o) => o.name).join(', ')}</small>}
              {x.note && <em>{x.note}</em>}
            </div>
            {prices && <span>{money(x.quantity * x.unitCents)}</span>}
          </li>
        ))}
      </ul>
      {order.note && <p className="ow-note"><b>Ghi chú</b> {order.note}</p>}
    </>
  );
}

/** Where the driver has to go, with the guest's phone and the way there one tap apart. */
function Destination({ order, now }: { order: Order; now?: number }) {
  const [street, town, extra] = order.address.split('\n');
  const there = now && order.status !== 'NEW' ? arrivesAt(order) : null;
  return (
    <div className="ow-to">
      <p><b>{street}</b><span>{town}</span>{extra && <em>{extra}</em>}{there && now && <small>Khách nhận khoảng {when(there, now)}</small>}</p>
      {order.phone && order.phone !== '—' && <a href={phoneHref(order.phone)} aria-label={'Gọi ' + (order.customer_name || 'khách')}><Phone aria-hidden/></a>}
      <a href={routeHref([street, town].filter(Boolean).join(', '))} target="_blank" rel="noopener noreferrer" aria-label="Mở bản đồ"><MapPin aria-hidden/></a>
    </div>
  );
}

function Minutes({ value, options, change }: { value: number; options: number[]; change: (minutes: number) => void }) {
  return (
    <div className="ow-chips" role="group" aria-label="Xong sau bao nhiêu phút">
      {options.map((n) => (
        <button type="button" key={n} aria-pressed={value === n} onClick={() => change(n)}>{n}</button>
      ))}
    </div>
  );
}

/** Refusing swaps the buttons for a reason, so one stray tap never turns a guest away. */
function Refuse({ label, busy, back, submit }: { label: string; busy: boolean; back: () => void; submit: (reason: string) => void }) {
  const [reason, setReason] = useState('');
  return (
    <div className="ow-refuse">
      <div className="ow-chips ow-chips-3" role="group" aria-label="Lý do có sẵn">
        {Object.entries(refusals).map(([code, text]) => (
          <button type="button" key={code} aria-pressed={reason === code} onClick={() => setReason(reason === code ? '' : code)}>{text}</button>
        ))}
      </div>
      <Input aria-label="Lý do khác, khách sẽ đọc được" placeholder="Lý do khác (khách sẽ đọc được)" maxLength={300}
        value={reason in refusals ? '' : reason} onChange={(e) => setReason(e.target.value)}/>
      <div className="ow-decide">
        <Button variant="outline" disabled={busy} onClick={back}>Quay lại</Button>
        <Button variant="destructive" disabled={busy} onClick={() => submit(reason.trim())}><X/>{label}</Button>
      </div>
    </div>
  );
}

function CardHead({ order, now, open }: { order: Order; now: number; open: () => void }) {
  const waiting = order.status === 'NEW' && now - Date.parse(order.created_at) > PATIENCE;
  return (
    <button type="button" className="ow-card-head" onClick={open} aria-label={'Chi tiết đơn ' + orderNo(order)}>
      <strong className="ow-number">{orderNo(order)}</strong>
      <span>
        <b>{order.customer_name || orderLabel(order)}</b>
        <small className={waiting ? 'late' : undefined}>
          {order.customer_name ? orderLabel(order) + ' · ' : ''}{ago(order.created_at, now)}{waiting ? ' đang chờ' : ''}
        </small>
      </span>
      <span className="ow-sum"><b>{money(order.total_cents)}</b><small>{dishCount(order)} món</small></span>
      <ChevronRight aria-hidden/>
    </button>
  );
}

function NewOrder({ order, now, prep, busy, act, open }: { order: Order; now: number; prep: number; busy: boolean; act: Act; open: () => void }) {
  const [minutes, setMinutes] = useState(prep);
  const [refusing, setRefusing] = useState(false);
  const planned = order.requested_at;
  const choices = [...new Set([15, 30, 45, 60, prep])].sort((a, b) => a - b);
  return (
    <article className="ow-card new">
      <CardHead order={order} now={now} open={open}/>
      <p className={'ow-wish' + (planned ? ' planned' : '')}>
        <Timer aria-hidden/>{planned ? (order.guests ? 'Món cho bàn đặt ' : isDelivery(order) ? 'Khách hẹn giao ' : 'Khách hẹn lấy ') + when(planned, now) : 'Càng sớm càng tốt'}
      </p>
      {isDelivery(order) && <Destination order={order}/>}
      <Dishes order={order}/>
      {!!order.guests && <p className="ow-hint">Nhận món là xác nhận luôn bàn này.</p>}
      {refusing ? (
        <Refuse label="Từ chối đơn" busy={busy} back={() => setRefusing(false)}
          submit={(reason) => void act(order, { status: 'CANCELLED', reason }, 'Đã từ chối đơn ' + orderNo(order))}/>
      ) : (
        <>
          {!planned && (
            <div className="ow-ready">
              <span>Xong sau (phút)</span>
              <Minutes value={minutes} options={choices} change={setMinutes}/>
              {isDelivery(order) && <small>Thêm {order.delivery_minutes} phút đi đường, khách nhận khoảng {clock(now + (minutes + (order.delivery_minutes ?? 0)) * MINUTE)}.</small>}
            </div>
          )}
          <div className="ow-decide">
            <Button variant="outline" disabled={busy} onClick={() => setRefusing(true)}>Từ chối</Button>
            <Button disabled={busy}
              onClick={() => void act(order, { status: 'PREPARING', ...(planned ? {} : { minutes }) }, 'Đã nhận đơn ' + orderNo(order))}>
              <Check/>{planned ? 'Nhận' : 'Nhận · ' + clock(now + minutes * MINUTE)}
            </Button>
          </div>
        </>
      )}
    </article>
  );
}

function OpenOrder({ order, now, busy, act, open, retime }: { order: Order; now: number; busy: boolean; act: Act; open: () => void; retime: () => void }) {
  const ready = order.status === 'READY', brought = isDelivery(order), away = !!order.left_at;
  const left = order.due_at ? Math.round((Date.parse(order.due_at) - now) / MINUTE) : 0;
  const late = !ready && !!order.due_at && left < 0;
  return (
    <article className={'ow-card ' + (ready ? 'ready' : late ? 'late' : 'cooking')}>
      <CardHead order={order} now={now} open={open}/>
      <p className={'ow-wish' + (ready ? ' done' : late ? ' late' : '')}>
        {away ? <Bike aria-hidden/> : ready ? <Check aria-hidden/> : <Timer aria-hidden/>}
        {ready ? brought ? away ? 'Đang giao · đi lúc ' + when(order.left_at!, now) : 'Món xong, chờ đi giao' : order.guests ? 'Sẵn sàng, mang ra bàn' : 'Sẵn sàng, chờ khách lấy'
          : order.due_at ? 'Xong lúc ' + when(order.due_at, now) + (late ? ' · trễ ' + span(-left) : left < 60 ? ' · còn ' + left + ' phút' : '')
          : statusLabels[order.status]}
      </p>
      {brought && <Destination order={order} now={now}/>}
      <Dishes order={order}/>
      <div className="ow-decide">
        {ready && brought && !away ? (
          <Button disabled={busy} onClick={() => void act(order, { left: true }, 'Đơn ' + orderNo(order) + ' đang trên đường giao')}><Bike/>Đi giao</Button>
        ) : ready ? (
          <Button disabled={busy} onClick={() => void act(order, { status: 'DONE' }, 'Đơn ' + orderNo(order) + ' đã giao khách')}>
            <Check/>{brought ? 'Đã giao' : order.tableNumber || order.guests ? 'Đã mang ra bàn' : 'Khách đã lấy'}
          </Button>
        ) : (
          <>
            <Button variant="outline" disabled={busy} onClick={retime}><Timer/>Đổi giờ</Button>
            <Button disabled={busy} onClick={() => void act(order, { status: 'READY' }, 'Đơn ' + orderNo(order) + ' đã xong')}><Check/>Xong món</Button>
          </>
        )}
      </div>
    </article>
  );
}

function Retime({ order, busy, act, close }: { order: Order; busy: boolean; act: Act; close: () => void }) {
  const [minutes, setMinutes] = useState(15);
  return (
    <Sheet title={'Đổi giờ xong · đơn ' + orderNo(order)} description="Khách thấy giờ mới ngay trên trang đơn hàng." close={close}>
      <div className="ow-ready">
        <span>Xong sau (phút), tính từ bây giờ</span>
        <Minutes value={minutes} options={[5, 10, 15, 20, 30, 45, 60, 90]} change={setMinutes}/>
      </div>
      <Button className="ow-wide" disabled={busy}
        onClick={() => void act(order, { minutes }, 'Giờ mới: ' + clock(Date.now() + minutes * MINUTE)).then((ok) => ok && close())}>
        <Check/>Xong lúc {clock(Date.now() + minutes * MINUTE)}
      </Button>
    </Sheet>
  );
}

function Details({ order, prep, busy, preview, act, close }: { order: Order; prep: number; busy: boolean; preview: boolean; act: Act; close: () => void }) {
  const [cancelling, setCancelling] = useState(false);
  const closed = order.status === 'DONE' || order.status === 'CANCELLED';
  const times: [string, string | null][] = [
    ['Đặt lúc', order.created_at],
    [isDelivery(order) ? 'Khách hẹn giao' : 'Khách hẹn', order.requested_at],
    ['Nhận lúc', order.accepted_at],
    ['Hẹn xong', order.due_at],
    ['Đi giao lúc', order.left_at ?? null],
  ];
  return (
    <Sheet title={'Đơn ' + orderNo(order)} close={close}>
      <div className="ow-detail-top">
        <div><b>{order.customer_name || orderLabel(order)}</b>{order.customer_name && <small>{orderLabel(order)}</small>}</div>
        <Status order={order}/>
      </div>
      {order.phone && order.phone !== '—' && <Button asChild variant="outline" className="ow-wide"><a href={'tel:' + order.phone}><Phone/>{order.phone}</a></Button>}
      {order.cancel_reason === MISSED && (
        <Button className="ow-wide" disabled={busy}
          onClick={() => void act(order, { status: 'PREPARING', minutes: prep }, 'Đã nhận lại đơn ' + orderNo(order)).then((ok) => ok && close())}>
          <Check/>{isDelivery(order) ? 'Khách vẫn muốn, làm món' : 'Khách vẫn lấy, làm món'}
        </Button>
      )}
      {isDelivery(order) ? order.address && <Destination order={order}/> : order.address && <p>{order.address}</p>}
      <Dishes order={order} prices/>
      <dl className="ow-facts">
        {order.discount_cents > 0 && <div><dt>Giảm giá{order.promotion && ' · ' + order.promotion}</dt><dd>−{money(order.discount_cents)}</dd></div>}
        {isDelivery(order) && <div><dt>Phí giao</dt><dd>{money(order.delivery_fee_cents ?? 0)}</dd></div>}
        <div className="total"><dt>{isDelivery(order) ? 'Thu của khách' : 'Tổng cộng'}</dt><dd>{money(order.total_cents)}</dd></div>
        {times.map(([label, at]) => at && <div key={label}><dt>{label}</dt><dd>{dayAndTime(at)}</dd></div>)}
        {order.cancel_reason && <div><dt>Lý do hủy</dt><dd>{refusalText(order.cancel_reason)}</dd></div>}
      </dl>
      {cancelling ? (
        <Refuse label="Hủy đơn" busy={busy} back={() => setCancelling(false)}
          submit={(reason) => void act(order, { status: 'CANCELLED', reason }, 'Đã hủy đơn ' + orderNo(order)).then((ok) => ok && close())}/>
      ) : (
        <>
          <div className="ow-decide">
            <Button variant="outline" onClick={() => printTickets([ticketOf(order)])}><Printer/>In Bon</Button>
            {!closed && <Button variant="outline" className="danger" disabled={busy} onClick={() => setCancelling(true)}><X/>Hủy đơn</Button>}
          </div>
          <Label className="ow-field">
            Sửa trạng thái khi bấm nhầm
            <NativeSelect disabled={busy || preview} value={order.status}
              onChange={(e) => void act(order, { status: e.target.value }, 'Đã sửa trạng thái')}>
              {Object.keys(statusLabels).map((status) => <NativeSelectOption key={status} value={status}>{statusText({ ...order, status })}</NativeSelectOption>)}
            </NativeSelect>
          </Label>
        </>
      )}
    </Sheet>
  );
}

function exportCsv(orders: Order[]) {
  const header = ['Số', 'Mã đơn', 'Thời gian (Berlin)', 'Nhận món', 'Khách', 'SĐT', 'Địa chỉ', 'Trạng thái', 'Số món', 'Giảm giá (EUR)', 'Phí giao (EUR)', 'Tổng (EUR)', 'Món', 'Ghi chú', 'Lý do hủy'];
  const rows = orders.map((o) => [
    o.number ?? '', o.id, dayAndTime(o.created_at), orderLabel(o), o.customer_name, o.phone, o.address.replaceAll('\n', ', '), statusText(o), dishCount(o),
    (o.discount_cents / 100).toFixed(2), ((o.delivery_fee_cents ?? 0) / 100).toFixed(2), (o.total_cents / 100).toFixed(2),
    o.items.map((x) => x.quantity + '× ' + x.name + (x.options?.length ? ' [' + x.options.map((y) => y.name).join(', ') + ']' : '') + (x.note ? ' (' + x.note + ')' : '')).join(' | '),
    o.note, refusalText(o.cancel_reason),
  ]);
  downloadCsv('don-hang-' + dayOf(Date.now()), [header, ...rows]);
}

function Past({ orders, open }: { orders: Order[]; open: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const term = folded(query.trim());
  const found = orders.filter((o) => folded([orderNo(o), o.id, o.customer_name, o.phone, o.address, orderLabel(o)].join(' ')).includes(term));
  return (
    <>
      <div className="ow-tools">
        <SearchField className="ow-search" placeholder="Tìm số đơn, tên, SĐT, địa chỉ" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}/>
        <Button variant="outline" size="icon" aria-label="Xuất CSV" title="Xuất CSV" disabled={!found.length} onClick={() => exportCsv(found)}><Download/></Button>
      </div>
      {found.length > 0 && (
        <ul className="ow-rows">
          {found.slice(0, shown).map((o) => (
            <li key={o.id}>
              <button type="button" onClick={() => open(o.id)}>
                <strong>{orderNo(o)}</strong>
                <span><b>{o.customer_name || orderLabel(o)}</b><small>{dayAndTime(o.created_at)}{o.cancel_reason && ' · ' + refusalText(o.cancel_reason)}</small></span>
                <span className="ow-sum"><b>{money(o.total_cents)}</b><Status order={o}/></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!found.length && <None title={orders.length ? 'Không tìm thấy đơn' : 'Chưa có đơn nào xong'}>{orders.length ? 'Thử tên, số điện thoại hoặc số đơn khác.' : 'Đơn đã giao hoặc đã hủy nằm ở đây.'}</None>}
      {found.length > shown && <Button variant="outline" className="ow-wide" onClick={() => setShown(shown + PAGE)}>Xem thêm {Math.min(PAGE, found.length - shown)} đơn</Button>}
    </>
  );
}

/** Today's orders nobody answered. The guest has been told, but may still be glad about a call. */
function Missed({ orders, open }: { orders: Order[]; open: (id: string) => void }) {
  return (
    <section className="ow-missed">
      <h2>Lỡ hôm nay</h2>
      <ul className="ow-rows">
        {orders.map((o) => (
          <li key={o.id}>
            <RowButton onClick={() => open(o.id)}>
              <strong>{orderNo(o)}</strong>
              <span><b>{o.customer_name || orderLabel(o)}</b><small>{clock(o.created_at)} · {o.phone ? 'Gọi lại cho khách' : 'Không ai nhận'}</small></span>
              <b>{money(o.total_cents)}</b>
              <ChevronRight aria-hidden/>
            </RowButton>
          </li>
        ))}
      </ul>
    </section>
  );
}

function None({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Empty className="ow-none" role="status">
      <EmptyHeader>
        <EmptyMedia variant="icon"><ClipboardList/></EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

type Tab = 'new' | 'open' | 'past';

/** Taking orders: what came in, what is being made, what is finished. */
export function AdminOrders({ orders, setOrders, reload, loaded, prep, preview, opened = '' }: {
  orders: Order[];
  setOrders: (orders: Order[]) => void;
  reload: () => Promise<void>;
  loaded: boolean;
  prep: number;
  preview: boolean;
  /** The order somebody picked on another page. */
  opened?: string;
}) {
  const now = useNow();
  const [picked, setPicked] = useState<Tab | null>(null);
  const [busy, setBusy] = useState('');
  const [selected, setSelected] = useState(opened);
  const [retiming, setRetiming] = useState('');
  const byDue = (a: Order, b: Order) => Date.parse(a.due_at ?? a.created_at) - Date.parse(b.due_at ?? b.created_at);
  const lists: Record<Tab, Order[]> = {
    new: orders.filter((o) => o.status === 'NEW').reverse(), // longest waiting first
    open: orders.filter((o) => o.status === 'PREPARING' || o.status === 'READY').sort(byDue),
    past: orders.filter((o) => o.status === 'DONE' || o.status === 'CANCELLED'),
  };
  const missed = lists.past.filter((o) => o.cancel_reason === MISSED && dayOf(o.requested_at ?? o.created_at) === dayOf(now));
  const tab = picked ?? (lists.new.length || !lists.open.length ? 'new' : 'open');
  // The first look opens the tab with something to do; after that the owner decides.
  useEffect(() => { if (loaded && !picked && orders.length) setPicked(tab); }, [loaded, picked, orders.length, tab]);

  const act: Act = async (order, change, done) => {
    if (busy) return false;
    if (preview) {
      const minutes = change.minutes ?? prep;
      setOrders(orders.map((o) => o.id !== order.id ? o : {
        ...o, status: change.left ? 'READY' : change.status ?? o.status, left_at: change.left ? new Date().toISOString() : change.status === 'DONE' ? o.left_at : null, cancel_reason: change.reason ?? '',
        due_at: change.minutes || !o.due_at ? new Date(Date.now() + minutes * MINUTE).toISOString() : o.due_at,
      }));
      toast.success(done);
      return true;
    }
    setBusy(order.id);
    try {
      await api('admin-orders', 'PATCH', { id: order.id, from: order.status, ...change });
      await reload();
      toast.success(done);
      return true;
    } catch (e) {
      if (e instanceof ApiFailure && e.reason === 'stale') {
        await reload();
        formError('Đơn này vừa được xử lý trên máy khác.');
      } else formError((e as Error).message);
      return false;
    } finally {
      setBusy('');
    }
  };
  const detail = orders.find((o) => o.id === selected);
  const retime = orders.find((o) => o.id === retiming);
  return (
    <>
      <Tabs className="ow-tabs" value={tab} onValueChange={(value) => setPicked(value as Tab)}>
        <TabsList aria-label="Nhóm đơn hàng">
          <TabsTrigger value="new">Mới{lists.new.length > 0 && <b className="hot">{lists.new.length}</b>}</TabsTrigger>
          <TabsTrigger value="open">Đang làm{lists.open.length > 0 && <b>{lists.open.length}</b>}</TabsTrigger>
          <TabsTrigger value="past">Đã xong</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === 'past' ? <Past orders={lists.past} open={setSelected}/>
        : lists[tab].length ? (
          <div className="ow-cards">
            {lists[tab].map((o) => tab === 'new'
              ? <NewOrder key={o.id} order={o} now={now} prep={prep} busy={busy === o.id} act={act} open={() => setSelected(o.id)}/>
              : <OpenOrder key={o.id} order={o} now={now} busy={busy === o.id} act={act} open={() => setSelected(o.id)} retime={() => setRetiming(o.id)}/>)}
          </div>
        ) : tab === 'new' ? <None title="Chưa có đơn mới">Đơn mới tự hiện ở đây và máy sẽ đổ chuông.</None>
        : <None title="Bếp đang rảnh">Đơn bạn đã nhận sẽ nằm ở đây.</None>}
      {tab === 'new' && missed.length > 0 && <Missed orders={missed} open={setSelected}/>}
      {detail && <Details order={detail} prep={prep} busy={busy === detail.id} preview={preview} act={act} close={() => setSelected('')}/>}
      {retime && <Retime order={retime} busy={busy === retime.id} act={act} close={() => setRetiming('')}/>}
    </>
  );
}
