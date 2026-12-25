import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  ArrowRight, ArrowUpRight, BadgePercent, BellOff, BellRing, CalendarDays, ChartColumn, ChefHat, ChevronLeft, ChevronRight, CircleOff,
  ClipboardList, Eye, EyeOff, Images, LayoutDashboard, LayoutGrid, LogOut, Mail, Megaphone, Newspaper, PanelsTopLeft, QrCode, Settings,
  ShoppingBag, Soup, Store, Users, UtensilsCrossed, Wheat, WifiOff,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Mishap } from '@/components/Mishap';
import { clearFormError, formError, rateLimitMessage, retrySeconds } from '@/lib/feedback';
import { homeScreenName } from '@/lib/home-screen';
import { useLive, useNow } from '@/lib/live';
import { useAutoPrint } from '@/lib/print-ticket';
import { clearNotices, forgetDevice, usePush, type Push } from '@/lib/push';
import { useBell } from '@/lib/ring';
import { apiUrl, isFlagship, tenant, withTenant } from '@/lib/tenant';
import { clock, dayOf, money, orderNo, previewOrders, type Order } from './admin-data';
import './admin-theme.css';
import './admin.css';
import './admin-layout.css';
import './admin-workspace.css';
import './owner.css';
import { AdminCatalog } from './AdminManagement';
import { AdminOrders } from './AdminOrders';
import { AdminPassword } from './AdminPassword';
import { AdminPromotions } from './AdminPromotions';
import { AdminSettings } from './AdminSettings';
import { Allergens } from './Allergens';
import { Customers } from './Customers';
import { Inbox } from './Inbox';
import { KitchenBoard } from './Kitchen';
import { KitchenAccess } from './KitchenAccess';
import { MediaLibrary } from './MediaLibrary';
import { AlertCard, DeviceSettings } from './OrderAlerts';
import { QrCodes } from './QrCodes';
import { Reservations } from './Reservations';
import { ServiceState } from './ServiceState';
import type { ShopState } from './lib/shop';
import { SoldOut } from './SoldOut';
const PageEditor = lazy(() => import('./PageEditor').then((m) => ({ default: m.PageEditor })));
const PostEditor = lazy(() => import('./PostEditor').then((m) => ({ default: m.PostEditor })));
const Announcements = lazy(() => import('./Announcements').then((m) => ({ default: m.Announcements })));
const AdminDashboard = lazy(() => import('./AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const Reports = lazy(() => import('./Reports').then((m) => ({ default: m.Reports })));

// What a shop needs during service comes first and is one tap away on a phone; the rest sits behind "Quản lý".
const tabs = ([
  { id: 'orders', label: 'Đơn hàng', short: 'Đơn', icon: ClipboardList, group: 'service' },
  { id: 'kitchen', label: 'Bếp', short: 'Bếp', icon: ChefHat, group: 'service' },
  { id: 'soldout', label: 'Hết món', short: 'Hết món', icon: CircleOff, group: 'service' },
  { id: 'menu', label: 'Thực đơn', short: 'Thực đơn', icon: UtensilsCrossed, group: 'shop' },
  { id: 'allergens', label: 'Dị ứng & phụ gia', short: 'Dị ứng', icon: Wheat, group: 'shop' },
  { id: 'promotions', label: 'Khuyến mãi', short: 'Khuyến mãi', icon: BadgePercent, group: 'shop' },
  { id: 'reservations', label: 'Đặt bàn', short: 'Đặt bàn', icon: CalendarDays, group: 'shop' },
  { id: 'customers', label: 'Khách hàng', short: 'Khách', icon: Users, group: 'shop' },
  { id: 'overview', label: 'Tổng quan', short: 'Tổng quan', icon: LayoutDashboard, group: 'shop' },
  { id: 'reports', label: 'Báo cáo', short: 'Báo cáo', icon: ChartColumn, group: 'shop' },
  { id: 'qr', label: 'Link & mã QR', short: 'Mã QR', icon: QrCode, group: 'shop' },
  { id: 'settings', label: 'Cài đặt', short: 'Cài đặt', icon: Settings, group: 'shop' },
  { id: 'pages', label: 'Nội dung trang', short: 'Nội dung', icon: PanelsTopLeft, group: 'site' },
  { id: 'posts', label: 'Blog', short: 'Blog', icon: Newspaper, group: 'site' },
  { id: 'media', label: 'Thư viện ảnh', short: 'Ảnh', icon: Images, group: 'site' },
  { id: 'announcements', label: 'Thông báo', short: 'Thông báo', icon: Megaphone, group: 'site' },
  { id: 'forms', label: 'Liên hệ', short: 'Liên hệ', icon: Mail, group: 'site' },
] as const).filter((tab) => isFlagship || tab.id !== 'posts'); // only Thiên Long's website has a blog
type Page = (typeof tabs)[number]['id'];
type Badges = { reservations: number; forms: number };
const groups = { service: 'Bán hàng', shop: 'Quản lý', site: 'Trang web' } as const;

const localPreview = import.meta.env.DEV && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
const preview = localPreview && location.pathname.replace(/\/+$/, '') === '/admin/preview';
const previewShop: ShopState = {
  slug: 'mau', name: 'Quán mẫu', address: '', phone: '', logo: '', accent: '', language: 'de', preparation_minutes: 20, acceptSchedule: null, holidays: [],
  acceptingNow: true, closedReason: null, closedMessage: '', opensAt: null, orderAhead: 1, phoneVerification: false, coupons: false, tableOrders: true, reservations: true, delivery: [{ zip: '12345', place: 'Musterstadt', feeCents: 200, minOrderCents: 1500, freeFromCents: 4000, minutes: 15 }], deliveryOff: false,
};
const previewPush: Push = { state: 'off', busy: false, toggle: async () => {} };
const noBadges: Badges = { reservations: preview ? 1 : 0, forms: preview ? 1 : 0 };

/** The page lives in the address, so the back button of a phone goes one page back instead of out of the app. */
function usePage(): [Page, (page: Page) => void] {
  const read = () => tabs.find((t) => t.id === location.hash.slice(1))?.id ?? 'orders';
  const [page, setPage] = useState<Page>(read);
  useEffect(() => {
    const follow = () => {
      setPage(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  return [page, (next) => { if (next !== page) location.hash = next; }];
}
function useCompact() {
  const query = '(max-width:960px)';
  const [compact, setCompact] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const change = () => setCompact(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  return compact;
}
const fromOperator = () => {
  try {
    return sessionStorage.getItem('tl-operator') === '1';
  } catch {
    return false;
  }
};

function loginError(status: number, reason?: string) {
  if (status === 401) return 'Mật khẩu không đúng. Vui lòng nhập lại.';
  if (status === 403) return 'Máy chủ từ chối địa chỉ đăng nhập. Kiểm tra kết nối API.';
  if (status === 503 && reason === 'Admin not configured') return 'Máy chủ chưa cấu hình đăng nhập quản trị.';
  if (status === 404) return 'Không tìm thấy tiệm này. Kiểm tra lại đường dẫn.';
  if (status >= 500) return 'Dịch vụ đăng nhập đang gặp lỗi. Vui lòng thử lại sau.';
  return 'Phản hồi đăng nhập không hợp lệ. Kiểm tra kết nối API.';
}

function Login({ name, onSignedIn }: { name: string; onSignedIn: () => void }) {
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [until, setUntil] = useState(0);
  const [seconds, setSeconds] = useState(0);
  // The owner's phone rings only while it is signed in; a shared computer should forget the sign-in.
  const [remember, setRemember] = useState(() => matchMedia('(pointer:coarse)').matches);
  useEffect(() => {
    if (!until) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setSeconds(left);
      if (!left) setUntil(0);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [until]);
  const login = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || until > Date.now()) return;
    const form = event.currentTarget;
    const password = new FormData(form).get('password');
    if (!password) return formError('Vui lòng nhập mật khẩu.');
    setBusy(true);
    clearFormError();
    try {
      const response = await fetch(apiUrl('login'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'admin', password, remember }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.authenticated !== true) {
        if (response.status !== 429) return formError(loginError(response.status, result?.error));
        if (response.headers.has('Retry-After')) setUntil(Date.now() + retrySeconds(response) * 1000);
        return formError(rateLimitMessage(response));
      }
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      form.reset();
      onSignedIn();
    } catch {
      formError('Không kết nối được máy chủ. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="ad-login">
      <div className="ad-login-shell">
        <div className="ad-login-photo" aria-hidden="true"/>
        <Card className="ad-login-card">
          <a className="ad-signature" href={withTenant(isFlagship ? '/' : '/online-bestellen/')}><Soup size={28}/>{name}</a>
          <h1>Đăng nhập quản trị</h1>
          <form noValidate onSubmit={(e) => void login(e)}>
            <Field className="gap-2">
              <FieldLabel htmlFor="admin-account">Tài khoản</FieldLabel>
              <Input id="admin-account" name="username" value="admin" readOnly autoComplete="username"/>
            </Field>
            <Field className="gap-2">
              <FieldLabel htmlFor="admin-password">Mật khẩu</FieldLabel>
              <InputGroup className="h-[46px] rounded-xl">
                <InputGroupInput id="admin-password" type={show ? 'text' : 'password'} name="password" onInput={clearFormError}
                  autoComplete="current-password" placeholder="Nhập mật khẩu" required/>
                <InputGroupAddon align="inline-end">
                  <InputGroupButton size="icon-sm" aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setShow(!show)}>{show ? <EyeOff/> : <Eye/>}</InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            </Field>
            <Label className="ow-remember"><Checkbox checked={remember} onCheckedChange={(on) => setRemember(on === true)}/>Giữ đăng nhập 30 ngày trên máy này</Label>
            <Button className="ad-primary" disabled={busy || seconds > 0}>
              {busy && <Spinner/>}
              {seconds > 0 ? 'Thử lại sau ' + seconds + ' giây' : busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
              {!busy && !seconds && <ArrowRight/>}
            </Button>
          </form>
        </Card>
      </div>
    </main>
  );
}

function PhoneNav({ page, navigate, counts }: { page: Page; navigate: (page: Page) => void; counts: Partial<Record<Page, number>> }) {
  const [open, setOpen] = useState(false);
  const go = (id: Page) => { setOpen(false); navigate(id); };
  const service = tabs.filter((t) => t.group === 'service');
  const waiting = tabs.reduce((sum, t) => sum + (t.group === 'service' ? 0 : counts[t.id] ?? 0), 0);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);
  return (
    <>
      {open && <div className="ow-scrim" onClick={() => setOpen(false)}/>}
      {open && (
        <div className="ow-more" role="dialog" aria-label="Quản lý">
          {(['shop', 'site'] as const).map((group) => (
            <section key={group} className={group}>
              <h2>{groups[group]}</h2>
              <div>
                {tabs.filter((t) => t.group === group).map((t) => (
                  <button type="button" key={t.id} data-page={t.id} aria-current={page === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
                    <t.icon aria-hidden/>{t.short}{!!counts[t.id] && <b>{counts[t.id]}</b>}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      <nav className="ow-nav" aria-label="Quản trị">
        {service.map((t) => (
          <button type="button" key={t.id} data-page={t.id} aria-current={!open && page === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <i><t.icon aria-hidden/>{!!counts[t.id] && <b>{counts[t.id]}</b>}</i>{t.short}
          </button>
        ))}
        <button type="button" className="ow-manage" aria-haspopup="dialog" aria-expanded={open}
          aria-current={open || !service.some((t) => t.id === page) ? 'page' : undefined} onClick={() => setOpen(!open)}>
          <i><LayoutGrid aria-hidden/>{waiting > 0 && <b>{waiting}</b>}</i>Quản lý
        </button>
      </nav>
    </>
  );
}

function Sidebar({ page, navigate, counts, name }: { page: Page; navigate: (page: Page) => void; counts: Partial<Record<Page, number>>; name: string }) {
  return (
    <aside className="ad-sidebar">
      <div className="ad-brand"><span><Soup size={24}/></span><div><b>{name}</b><small>Quản trị nhà hàng</small></div></div>
      <nav aria-label="Quản trị">
        {tabs.map((t, i) => (
          <Button key={t.id} data-page={t.id} data-section={t.group !== tabs[i - 1]?.group ? groups[t.group] : undefined} variant="ghost"
            aria-current={page === t.id ? 'page' : undefined} onClick={() => navigate(t.id)}>
            <t.icon size={19}/><span>{t.label}</span>{!!counts[t.id] && <b>{counts[t.id]}</b>}
          </Button>
        ))}
      </nav>
      {fromOperator() && <Button asChild variant="ghost" className="ad-store-link"><a href="/superadmin"><Store size={17}/>Superadmin<ArrowUpRight size={15}/></a></Button>}
      <Button asChild variant="ghost" className="ad-store-link"><a href={withTenant('/online-bestellen/')}><ShoppingBag size={17}/>Trang đặt món<ArrowUpRight size={15}/></a></Button>
    </aside>
  );
}

/** With "Tự nhận đơn" nobody has to answer, so an order that went straight to the kitchen rings only briefly. */
function useAutoAccepted(orders: Order[], loaded: boolean) {
  const known = useRef<Set<string> | null>(null);
  const [ringing, setRinging] = useState(false);
  useEffect(() => {
    if (!loaded) return;
    const seen = known.current;
    known.current = new Set(orders.map((o) => o.id));
    if (!seen) return;
    const fresh = orders.filter((o) => !seen.has(o.id) && o.status === 'PREPARING' && !!o.accepted_at && Date.parse(o.accepted_at) === Date.parse(o.created_at));
    if (!fresh.length) return;
    setRinging(true);
    toast.success(fresh.length > 1 ? fresh.length + ' đơn mới đã vào bếp' : 'Đơn mới ' + orderNo(fresh[0]) + ' đã vào bếp');
  }, [orders, loaded]);
  useEffect(() => {
    if (!ringing) return;
    const timer = setTimeout(() => setRinging(false), 5_900);
    return () => clearTimeout(timer);
  }, [ringing]);
  return ringing;
}

const greeting = (now: number) => {
  const hour = Number(clock(now).slice(0, 2));
  return hour < 11 ? 'Chào buổi sáng' : hour < 14 ? 'Chào buổi trưa' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
};

export function AdminPortal() {
  const [authenticated, setAuthenticated] = useState(preview);
  const [checking, setChecking] = useState(!preview);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [opening, setOpening] = useState('');
  const [page, navigate] = usePage();
  // The back button of a phone changes the page too: nothing opened on the old one may stay on top of the new one.
  useEffect(() => () => { setSharing(false); setOpening(''); }, [page]);
  const compact = useCompact();
  const now = useNow();
  const signedIn = authenticated && !preview;
  const orders = useLive<Order[]>(signedIn ? 'admin-orders' : null, 12_000, preview ? previewOrders : []);
  const shop = useLive<ShopState | null>(preview || missing ? null : 'restaurant', 60_000, preview ? previewShop : null);
  const badges = useLive<Badges>(signedIn ? 'admin-counts' : null, 60_000, noBadges);
  const waiting = orders.data.filter((o) => o.status === 'NEW').length;
  const autoAccepted = useAutoAccepted(orders.data, signedIn && orders.loaded);
  const bell = useBell(signedIn && (waiting > 0 || autoAccepted));
  const devicePush = usePush(signedIn);
  const push = preview ? previewPush : devicePush;
  const printing = useAutoPrint(orders.data, orders.loaded);
  const name = shop.data?.name || 'Quản trị nhà hàng';

  useEffect(() => {
    document.documentElement.classList.add('ad-document');
    return () => document.documentElement.classList.remove('ad-document');
  }, []);
  useEffect(() => { document.title = (waiting ? '(' + waiting + ') ' : '') + name; }, [waiting, name]);
  useEffect(() => homeScreenName(name), [name]);
  useEffect(() => { if (orders.loaded && !waiting) void clearNotices().catch(() => {}); }, [orders.loaded, waiting]);
  useEffect(() => {
    // A tap on a notice, passed on by the service worker.
    const follow = (e: MessageEvent) => { if (tabs.some((t) => t.id === e.data?.page)) location.hash = e.data.page; };
    navigator.serviceWorker?.addEventListener('message', follow);
    return () => navigator.serviceWorker?.removeEventListener('message', follow);
  }, []);
  useEffect(() => {
    if (preview) return;
    fetch(apiUrl('session'))
      .then(async (r) => {
        if (r.status === 404) return setMissing(true);
        if (!r.ok) throw Error();
        setAuthenticated((await r.json()).authenticated === true);
      })
      .catch(() => formError('Không kết nối được API. Kiểm tra môi trường chạy server.'))
      .finally(() => setChecking(false));
  }, []);
  const signOut = useCallback(() => {
    setAuthenticated(false);
    orders.setData([]);
  }, [orders.setData]);
  useEffect(() => {
    if (orders.problem !== 'signed-out' || !authenticated) return;
    signOut();
    formError('Phiên đăng nhập đã hết hạn.');
  }, [orders.problem, authenticated, signOut]);
  const logout = async () => {
    if (preview) { location.href = withTenant('/admin'); return; }
    setBusy(true);
    try {
      await forgetDevice().catch(() => {}); // needs the session that is about to end
      const response = await fetch(apiUrl('logout'), { method: 'POST' });
      if (!response.ok) throw Error();
      signOut();
    } catch {
      formError('Chưa đăng xuất được. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  if (checking) return <main className="ad-login"><p role="status">Đang kiểm tra phiên đăng nhập…</p></main>;
  if (missing) return (
    <main className="ad-login">
      <Card className="ad-login-card">
        <h1>Không tìm thấy tiệm</h1>
        <p className="ad-muted">Tiệm “{tenant}” không tồn tại hoặc đang tạm khóa.</p>
        <Button asChild><a href={fromOperator() ? '/superadmin' : '/admin'}>{fromOperator() ? 'Về superadmin' : 'Về trang đăng nhập'}</a></Button>
      </Card>
    </main>
  );
  if (!authenticated) return <Login name={name} onSignedIn={() => setAuthenticated(true)}/>;

  const today = orders.data.filter((o) => dayOf(o.created_at) === dayOf(now) && o.status !== 'CANCELLED');
  const earned = today.filter((o) => o.status === 'DONE').reduce((sum, o) => sum + o.total_cents, 0);
  const counts: Partial<Record<Page, number>> = {
    orders: waiting,
    kitchen: orders.data.filter((o) => o.status === 'PREPARING').length,
    reservations: badges.data.reservations,
    forms: badges.data.forms,
  };
  const current = tabs.find((t) => t.id === page)!;
  const bellButton = (
    <Button variant="outline" size="icon" aria-label={bell.on ? 'Tắt chuông đơn mới' : 'Bật chuông đơn mới'} aria-pressed={bell.on} onClick={bell.toggle}>
      {bell.on ? <BellRing/> : <BellOff/>}
    </Button>
  );
  return (
    <div className={'ad-app ow-app' + (compact ? ' compact' : '')}>
      {!compact && <Sidebar page={page} navigate={navigate} counts={counts} name={name}/>}
      <div className="ad-workspace">
        {!compact ? (
          <header className="ad-topbar">
            <span>{name} <ChevronRight size={13}/><b>{current.label}</b></span>
            <span>{bellButton}<Button size="icon-sm" variant="ghost" aria-label="Đăng xuất quản trị" disabled={busy} onClick={() => void logout()}><LogOut/></Button></span>
          </header>
        ) : page === 'orders' ? (
          <header className="ow-head">
            <div><small>{greeting(now)}</small><h1>{name}</h1></div>
            {bellButton}
            <Button variant="outline" size="icon" aria-label="Cài đặt" onClick={() => navigate('settings')}><Settings/></Button>
          </header>
        ) : (
          <header className="ow-bar">
            <Button variant="outline" size="icon" aria-label="Về đơn hàng" onClick={() => navigate('orders')}><ChevronLeft/></Button>
            <b>{current.label}</b>
            {page === 'kitchen' ? <Button variant="outline" size="icon" aria-label="Mở trên máy của bếp" onClick={() => setSharing(true)}><QrCode/></Button> : <i/>}
          </header>
        )}
        <main className="ad-content">
          {compact && fromOperator() && <a className="ow-operator" href="/superadmin"><ChevronLeft/>Superadmin</a>}
          {preview && <div className="ad-preview" role="status"><span>Dữ liệu mẫu · Không lưu thay đổi</span><a href={withTenant('/admin')}>Thoát xem thử</a></div>}
          {orders.problem === 'offline' && <p className="ow-offline" role="alert"><WifiOff/>Mất kết nối, có thể đang thiếu đơn mới. Đang thử lại…</p>}
          {bell.blocked && !preview && <p className="ow-tap" role="status"><BellRing/>Chạm vào màn hình để bật chuông báo đơn.</p>}
          <Mishap key={page}>
            {page === 'orders' && (
              <div className="ow-orders">
                {shop.data && <ServiceState shop={shop.data} setShop={shop.setData} preview={preview}/>}
                {!preview && !fromOperator() && !waiting && <AlertCard push={push}/>}
                <button type="button" className="ow-today" onClick={() => navigate('overview')}>
                  <span>Hôm nay</span><b>{today.length} đơn</b><b>{money(earned)}</b><ChevronRight aria-hidden/>
                </button>
                {!orders.loaded && !preview ? <p className="ow-loading" role="status"><Spinner/>Đang tải đơn…</p> : (
                  <AdminOrders orders={orders.data} setOrders={orders.setData} reload={orders.reload} loaded={orders.loaded || preview}
                    prep={shop.data?.preparation_minutes ?? 20} preview={preview} opened={opening}/>
                )}
              </div>
            )}
            {page === 'kitchen' && (
              <>
                {!compact && <div className="ad-page-heading"><h1>Bếp</h1><Button onClick={() => setSharing(true)}><QrCode/>Mở trên máy của bếp</Button></div>}
                <KitchenBoard preview={preview}/>
              </>
            )}
            {page === 'soldout' && <SoldOut preview={preview}/>}
            {page === 'menu' && <AdminCatalog preview={preview}/>}
            {page === 'allergens' && <Allergens preview={preview}/>}
            {page === 'promotions' && <AdminPromotions preview={preview}/>}
            {page === 'customers' && <Customers preview={preview}/>}
            {page === 'reservations' && (
              <>
                {!compact && <div className="ad-page-heading"><h1>Đặt bàn</h1></div>}
                <Reservations preview={preview} onChange={() => void badges.reload()}/>
              </>
            )}
            {page === 'media' && <MediaLibrary preview={preview}/>}
            {page === 'forms' && <Inbox preview={preview} onChange={() => void badges.reload()}/>}
            {page === 'qr' && (
              <>
                {!compact && <div className="ad-page-heading"><h1>Link & mã QR</h1></div>}
                {shop.data ? <QrCodes shop={shop.data} setShop={shop.setData} preview={preview}/> : <p className="ow-loading" role="status"><Spinner/>Đang tải…</p>}
              </>
            )}
            {page === 'settings' && (
              <>
                {!compact && <div className="ad-page-heading"><h1>Cài đặt</h1></div>}
                <DeviceSettings push={push} bell={bell} printing={printing}/>
                <AdminSettings preview={preview} onSaved={shop.setData}/>
                <section className="ow-panel ow-account">
                  <h2>Tài khoản</h2>
                  <AdminPassword preview={preview} onSignOut={signOut}/>
                  <Button asChild variant="outline"><a href={withTenant('/online-bestellen/')}><ShoppingBag/>Xem trang đặt món</a></Button>
                  <div className="ad-settings-logout"><Button variant="outline" onClick={() => void logout()} disabled={busy}><LogOut size={18}/>{preview ? 'Thoát xem thử' : 'Đăng xuất'}</Button></div>
                </section>
              </>
            )}
            <Suspense fallback={<Spinner/>}>
              {page === 'overview' && <AdminDashboard badges={badges.data} onTask={navigate} preview={preview} orders={orders.data}
                onReports={() => navigate('reports')} onOrders={() => navigate('orders')} onOpen={(id) => { setOpening(id); navigate('orders'); }}/>}
              {page === 'reports' && <Reports preview={preview}/>}
              {page === 'pages' && <PageEditor preview={preview}/>}
              {page === 'posts' && <PostEditor preview={preview}/>}
              {page === 'announcements' && <Announcements preview={preview}/>}
            </Suspense>
          </Mishap>
        </main>
      </div>
      {compact && <PhoneNav page={page} navigate={navigate} counts={counts}/>}
      {sharing && <KitchenAccess preview={preview} close={() => setSharing(false)}/>}
    </div>
  );
}
