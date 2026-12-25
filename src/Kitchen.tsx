import { useEffect, useRef, useState } from 'react';
import { BellOff, BellRing, Check, ChefHat, Printer, Undo2, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Spinner } from '@/components/ui/spinner';
import { formError } from '@/lib/feedback';
import { homeScreenName } from '@/lib/home-screen';
import { useLive, useNow } from '@/lib/live';
import { printTickets } from '@/lib/print-ticket';
import { useBell, useWakeLock } from '@/lib/ring';
import { api, ApiFailure } from '@/lib/api';
import { tenantKey } from '@/lib/tenant';
import { clock, dayOf, orderLabel, orderNo, span, when } from './admin-data';
import './admin-theme.css';
import './admin-workspace.css';
import './owner.css';

export type Ticket = {
  id: string;
  number: number | null;
  status: string;
  tableNumber: string | null;
  guests?: number | null;
  delivery?: boolean;
  customer: string;
  note: string;
  createdAt: string;
  requestedAt: string | null;
  dueAt: string | null;
  items: { name: string; quantity: number; options: string[]; note: string }[];
};

const MINUTE = 60_000;
/** From here on a ticket turns amber: the kitchen should be plating it. */
const SOON = 5;

const inMinutes = (minutes: number) => new Date(Date.now() + minutes * MINUTE).toISOString();
const previewTickets = (): Ticket[] => [
  { id: 'demo1', number: 4, status: 'PREPARING', tableNumber: '4', customer: '', note: '', createdAt: inMinutes(-18), requestedAt: null, dueAt: inMinutes(-2), items: [
    { name: 'Bún chả nướng than hoa', quantity: 1, options: [], note: '' },
    { name: 'Nem cua bể giòn rụm (2 cuốn)', quantity: 2, options: [], note: '' },
  ] },
  { id: 'demo2', number: 6, status: 'PREPARING', tableNumber: null, customer: 'Lan', note: 'Cho xin thêm đũa.', createdAt: inMinutes(-3), requestedAt: null, dueAt: inMinutes(17), items: [
    { name: 'Phở bò tái lăn đặc biệt', quantity: 2, options: ['Tô lớn'], note: 'Không hành' },
    { name: 'Cơm gà tay cầm Hội An', quantity: 1, options: [], note: 'Ít cay' },
  ] },
  { id: 'demo3', number: 3, status: 'READY', tableNumber: null, customer: 'Schneider', note: '', createdAt: inMinutes(-40), requestedAt: null, dueAt: inMinutes(-12), items: [
    { name: 'Chè khúc bạch hạt chia', quantity: 3, options: [], note: '' },
  ] },
];

const TICKS = tenantKey('kitchen-ticks');
function useTicks() {
  const [ticks, setTicks] = useState<string[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(TICKS) ?? '[]') as string[];
    } catch {
      return [];
    }
  });
  const toggle = (key: string) => {
    const next = ticks.includes(key) ? ticks.filter((x) => x !== key) : [...ticks.slice(-200), key];
    setTicks(next);
    try {
      sessionStorage.setItem(TICKS, JSON.stringify(next));
    } catch {
      /* the ticks then last until the page closes */
    }
  };
  return { ticked: (key: string) => ticks.includes(key), toggle };
}

function Bon({ ticket, now, fresh, busy, ticked, tick, finish }: {
  ticket: Ticket;
  now: number;
  fresh: boolean;
  busy: boolean;
  ticked: (key: string) => boolean;
  tick: (key: string) => void;
  finish: () => void;
}) {
  const left = ticket.dueAt ? Math.round((Date.parse(ticket.dueAt) - now) / MINUTE) : null;
  const urgency = left === null ? '' : left < 0 ? ' late' : left <= SOON ? ' soon' : '';
  return (
    <article className={'ow-bon' + urgency + (fresh ? ' fresh' : '')}>
      <header>
        <strong>{orderNo(ticket)}</strong>
        <span><b>{orderLabel(ticket)}</b>{ticket.customer && <small>{ticket.customer}</small>}</span>
        {ticket.dueAt && (
          <time dateTime={ticket.dueAt}>
            <b>{when(ticket.dueAt, now)}</b>
            {left !== null && left < 60 && <small>{left < 0 ? 'trễ ' + span(-left) : 'còn ' + left + ' phút'}</small>}
          </time>
        )}
      </header>
      <ul>
        {ticket.items.map((x, i) => {
          const key = ticket.id + ':' + i;
          return (
            <li key={i}>
              <button type="button" aria-pressed={ticked(key)} onClick={() => tick(key)}>
                <b>{x.quantity}×</b>
                <span>
                  {x.name}
                  {x.options.length > 0 && <small>{x.options.join(', ')}</small>}
                  {x.note && <em>{x.note}</em>}
                </span>
                <i aria-hidden><Check/></i>
              </button>
            </li>
          );
        })}
      </ul>
      {ticket.note && <p className="ow-note"><b>Ghi chú</b> {ticket.note}</p>}
      <footer>
        <Button variant="outline" size="icon" aria-label={'In Bon ' + orderNo(ticket)} onClick={() => printTickets([ticket])}><Printer/></Button>
        <Button disabled={busy} onClick={finish}><Check/>Xong</Button>
      </footer>
    </article>
  );
}

/** The tickets (Bons) the kitchen works through: what to cook, how, and until when. */
export function KitchenBoard({ preview = false, bell, signedOut }: {
  preview?: boolean;
  /** Called when a ticket arrives that was not on the board before. */
  bell?: () => void;
  signedOut?: () => void;
}) {
  const { data: tickets, setData, problem, loaded, reload } =
    useLive<Ticket[]>(preview ? null : 'kitchen-orders', 10_000, preview ? previewTickets() : []);
  const now = useNow(10_000);
  const [busy, setBusy] = useState('');
  const { ticked, toggle } = useTicks();
  const known = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<string[]>([]);
  useWakeLock();

  useEffect(() => { if (problem === 'signed-out') signedOut?.(); }, [problem, signedOut]);

  const cooking = tickets.filter((t) => t.status === 'PREPARING');
  const ids = cooking.map((t) => t.id).join();
  useEffect(() => {
    if (!loaded) return;
    const current = ids ? ids.split(',') : [];
    const arrived = known.current ? current.filter((id) => !known.current!.has(id)) : [];
    known.current = new Set([...(known.current ?? []), ...current]);
    if (!arrived.length) return;
    setFresh(arrived);
    bell?.();
  }, [ids, loaded, bell]);
  useEffect(() => {
    if (!fresh.length) return;
    const timer = setTimeout(() => setFresh([]), 20_000);
    return () => clearTimeout(timer);
  }, [fresh]);

  const move = async (ticket: Ticket, status: 'PREPARING' | 'READY') => {
    if (busy) return;
    setBusy(ticket.id);
    try {
      if (!preview) await api('kitchen-orders', 'PATCH', { id: ticket.id, status });
      known.current?.add(ticket.id);
      setData((current) => current.map((t) => (t.id === ticket.id ? { ...t, status } : t)));
      if (status === 'READY')
        toast.success('Đơn ' + orderNo(ticket) + ' đã xong', { action: { label: 'Hoàn tác', onClick: () => void move(ticket, 'PREPARING') } });
    } catch (e) {
      formError(e instanceof ApiFailure && e.reason === 'stale' ? 'Đơn này vừa được đổi trên máy khác.' : (e as Error).message);
    } finally {
      setBusy('');
      void reload();
    }
  };

  const today = dayOf(now);
  const planned = cooking.filter((t) => t.dueAt && dayOf(t.dueAt) > today);
  const current = cooking.filter((t) => !planned.includes(t));
  const done = tickets.filter((t) => t.status === 'READY').reverse();
  const bon = (t: Ticket) => (
    <Bon key={t.id} ticket={t} now={now} fresh={fresh.includes(t.id)} busy={busy === t.id}
      ticked={ticked} tick={toggle} finish={() => void move(t, 'READY')}/>
  );
  if (!loaded && !preview) return <p className="ow-loading" role="status"><Spinner/>Đang tải Bon…</p>;
  return (
    <div className="ow-kitchen">
      {problem === 'offline' && <p className="ow-offline" role="alert"><WifiOff/>Mất kết nối. Bon có thể đã cũ, đang thử lại…</p>}
      {current.length ? <div className="ow-cards">{current.map(bon)}</div> : (
        <Empty className="ow-none" role="status">
          <EmptyHeader>
            <EmptyMedia variant="icon"><ChefHat/></EmptyMedia>
            <EmptyTitle>Chưa có Bon nào</EmptyTitle>
            <EmptyDescription>Đơn chủ tiệm đã nhận sẽ tự hiện ở đây.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {planned.length > 0 && <section><h2>Hẹn ngày khác</h2><div className="ow-cards">{planned.map(bon)}</div></section>}
      {done.length > 0 && (
        <section>
          <h2>Vừa xong</h2>
          <ul className="ow-rows">
            {done.slice(0, 8).map((t) => (
              <li key={t.id}>
                <strong>{orderNo(t)}</strong>
                <span><b>{orderLabel(t)}{t.customer && ' · ' + t.customer}</b><small>{t.items.map((x) => x.quantity + '× ' + x.name).join(', ')}</small></span>
                <Button variant="outline" size="sm" disabled={busy === t.id} onClick={() => void move(t, 'PREPARING')}><Undo2/>Làm lại</Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

type Access = 'checking' | 'open' | 'closed' | 'old-link' | 'offline';

/**
 * `/bep`: the kitchen's own page. The owner hands over a link whose hash carries the key. The key stays in
 * the address on purpose: an iPhone opens a page saved to the home screen without its cookies.
 */
export function Kitchen() {
  const [access, setAccess] = useState<Access>('checking');
  const [name, setName] = useState('');
  const [attempt, retry] = useState(0);
  const [ringing, setRinging] = useState(false);
  const { on, toggle, blocked } = useBell(ringing);
  const now = useNow(10_000);

  useEffect(() => {
    document.documentElement.classList.add('ad-document');
    return () => document.documentElement.classList.remove('ad-document');
  }, []);
  useEffect(() => { document.title = name ? 'Bếp · ' + name : 'Bếp'; }, [name]);
  useEffect(() => homeScreenName('Bếp'), []);
  useEffect(() => {
    let live = true;
    const key = new URLSearchParams(location.hash.slice(1)).get('k');
    void (async () => {
      let refused = false;
      try {
        if (key) await api('kitchen-login', 'POST', { key }).catch((e) => {
          if (!(e instanceof ApiFailure) || e.status !== 401) throw e;
          refused = true;
        });
        const session = await api<{ authenticated: boolean; name: string }>('kitchen-session');
        if (!live) return;
        setName(session.name);
        setAccess(session.authenticated ? 'open' : refused ? 'old-link' : 'closed');
      } catch {
        if (live) setAccess('offline');
      }
    })();
    return () => { live = false; };
  }, [attempt]);
  useEffect(() => {
    if (!ringing) return;
    const timer = setTimeout(() => setRinging(false), 5_900);
    return () => clearTimeout(timer);
  }, [ringing]);
  const ring = useRef(() => setRinging(true)).current;
  const lockOut = useRef(() => setAccess('old-link')).current;

  return (
    <div className="ad-app ow-app ow-bep">
      <header className="ow-head">
        <ChefHat aria-hidden/>
        <div><h1>{name || 'Bếp'}</h1><small>Bếp · {clock(now)}</small></div>
        {access === 'open' && (
          <Button variant="outline" size="icon" aria-label={on ? 'Tắt chuông' : 'Bật chuông'} aria-pressed={on} onClick={toggle}>
            {on ? <BellRing/> : <BellOff/>}
          </Button>
        )}
      </header>
      <main>
        {access === 'open' && blocked && <p className="ow-tap" role="status"><BellRing/>Chạm vào màn hình để bật chuông báo Bon mới.</p>}
        {access === 'open' && <KitchenBoard bell={ring} signedOut={lockOut}/>}
        {access === 'checking' && <p className="ow-loading" role="status"><Spinner/>Đang mở màn hình bếp…</p>}
        {(access === 'closed' || access === 'old-link') && (
          <Empty className="ow-none">
            <EmptyHeader>
              <EmptyMedia variant="icon"><ChefHat/></EmptyMedia>
              <EmptyTitle>{access === 'closed' ? 'Máy này chưa vào bếp' : 'Link bếp không còn dùng được'}</EmptyTitle>
              <EmptyDescription>Nhờ chủ tiệm mở trang quản trị, chọn Bếp rồi “Mở trên máy của bếp” để gửi link hoặc cho quét mã.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {access === 'offline' && (
          <Empty className="ow-none">
            <EmptyHeader>
              <EmptyMedia variant="icon"><WifiOff/></EmptyMedia>
              <EmptyTitle>Không kết nối được</EmptyTitle>
              <EmptyDescription>Kiểm tra mạng rồi thử lại.</EmptyDescription>
            </EmptyHeader>
            <Button onClick={() => { setAccess('checking'); retry(attempt + 1); }}>Thử lại</Button>
          </Empty>
        )}
      </main>
    </div>
  );
}
