// /superadmin: the operator's page over all shops. It never sends ?tenant= — it is not inside any shop.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  ArrowRight, ArrowUpRight, BellRing, Check, Circle, ClipboardList, Copy, Euro, Eye, EyeOff, KeyRound, LogIn, LogOut,
  Pencil, Phone, Plus, Power, RefreshCw, Search, ShoppingBag, Store, Trash2,
} from 'lucide-react';
import { ConfirmDelete } from '@/components/ConfirmDelete';
import { Modal } from '@/components/Modal';
import { SearchField } from '@/components/SearchField';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { clearFormError, formError, rateLimitMessage } from '@/lib/feedback';
import { homeScreen } from '@/lib/home-screen';
import { useLive, useNow } from '@/lib/live';
import { OPERATOR, usePush, type PushState } from '@/lib/push';
import { dayAndTime, money, span } from './admin-data';
import { berlinTime } from './Studio';
import './admin-theme.css';
import './admin.css';
import './admin-layout.css';
import './admin-workspace.css';
import './superadmin.css';

const steps = {
  contact: 'Địa chỉ và số điện thoại',
  menu: 'Thực đơn',
  allergens: 'Dị ứng và phụ gia từng món',
  hours: 'Giờ nhận đơn',
  password: 'Mật khẩu riêng của tiệm',
  alerts: 'Bật báo đơn trên điện thoại',
  legal: 'Impressum và Datenschutz',
  live: 'Mở nhận đơn online',
};
type Step = keyof typeof steps;
const stepKeys = Object.keys(steps) as Step[];

type Shop = {
  id: string; slug: string; name: string; domain: string | null; active: boolean; flagship: boolean;
  created_at: string; address: string; phone: string;
  accepting: boolean; acceptingNow: boolean; closedReason: keyof typeof closed | null; reservations: boolean;
  menu_items: number; orders: number; orders_today: number; orders_30d: number; revenue_30d_cents: number; missed_30d: number;
  last_order_at: string | null; setup: Record<Step, boolean>;
};
/** A shop whose guests wait for an answer right now. */
type Unanswered = { id: string; name: string; phone: string; orders: number; since: string; requested: string | null };
type Credentials = { title: string; slug: string; password: string };

const doneSteps = (shop: Shop) => stepKeys.filter((step) => shop.setup[step]).length;
const isReady = (shop: Shop) => doneSteps(shop) === stepKeys.length;
const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd');
const slugOf = (name: string) => fold(name).replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-+|-+$/g, '');
const adminUrl = (slug: string) => '/admin?tenant=' + slug;
const orderUrl = (slug: string) => '/online-bestellen/?tenant=' + slug;

const reasons: Record<string, string> = {
  'slug-taken': 'Mã tiệm này đã có tiệm khác dùng.',
  'domain-taken': 'Tên miền này đang gắn với tiệm khác.',
  'target-not-empty': 'Tiệm này đã có món nên không chép đè.',
  'source-missing': 'Không tìm thấy tiệm để chép thực đơn.',
  'not-found': 'Không tìm thấy tiệm này. Có thể tiệm vừa bị xoá.',
  'is-default': 'Không xoá được tiệm gốc.',
  'disable-default': 'Không tắt được tiệm gốc.',
  'bad-confirm': 'Mã tiệm nhập lại chưa khớp.',
  disabled: 'Tiệm đang tắt. Bật lại trước khi mở trang quản trị.',
};
const invalid: Record<string, string> = {
  name: 'Tên tiệm cần từ 2 đến 120 ký tự.',
  slug: 'Mã tiệm chỉ gồm chữ thường, số và dấu gạch ngang. Không dùng admin, shop, www, api, superadmin.',
  domain: 'Tên miền chưa đúng. Ví dụ: pho-viet.de',
  address: 'Địa chỉ dài tối đa 300 ký tự.',
  phone: 'Số điện thoại dài tối đa 40 ký tự.',
};

class Refused extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}
async function call<T = unknown>(action: string, body?: object): Promise<T> {
  const response = await fetch('/api/index?action=' + action, body && {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }).catch(() => { throw new Refused('Không kết nối được máy chủ. Vui lòng thử lại.', 0); });
  const data = await response.json().catch(() => null);
  if (response.ok && data) return data as T;
  throw new Refused(
    response.status === 429 ? rateLimitMessage(response)
      : reasons[data?.reason] ?? invalid[data?.field]
        ?? (response.status === 401 ? 'Phiên đã hết hạn. Đăng nhập lại.' : 'Chưa thực hiện được. Vui lòng thử lại.'),
    response.status,
  );
}
async function copy(text: string, message: string) {
  try { await navigator.clipboard.writeText(text); toast.success(message); }
  catch { toast.error('Trình duyệt không cho chép. Hãy bôi đen rồi chép tay.'); }
}

export function Superadmin() {
  const [state, setState] = useState<'checking' | 'out' | 'in'>('checking');
  const [configured, setConfigured] = useState(true);
  useEffect(() => {
    document.title = 'Superadmin';
    document.documentElement.classList.add('ad-document');
    homeScreen('superadmin');
    call<{ authenticated: boolean; configured: boolean }>('super-session')
      .then((session) => { setConfigured(session.configured); setState(session.authenticated ? 'in' : 'out'); })
      .catch((error: Error) => { setState('out'); formError(error.message); });
    return () => document.documentElement.classList.remove('ad-document');
  }, []);
  if (state === 'checking') return <main className="ad-login"><p role="status">Đang kiểm tra phiên đăng nhập…</p></main>;
  if (state === 'out') return <SignIn configured={configured} onSignIn={() => setState('in')}/>;
  return <Shops onSignOut={() => setState('out')}/>;
}

function SignIn({ configured, onSignIn }: { configured: boolean; onSignIn: () => void }) {
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const secret = String(new FormData(event.currentTarget).get('secret') ?? '').trim();
    if (busy) return;
    if (!secret) return formError('Vui lòng nhập khoá superadmin.');
    setBusy(true);
    clearFormError();
    try {
      await call('super-login', { secret });
      onSignIn();
    } catch (error) {
      const { status, message } = error as Refused;
      formError(status === 401 ? 'Khoá không đúng.' : status === 503 ? 'Máy chủ chưa có khoá superadmin.' : message);
    } finally { setBusy(false); }
  }
  return <main className="ad-login"><div className="ad-login-shell">
    <div className="ad-login-photo" aria-hidden="true"/>
    <Card className="ad-login-card">
      <span className="ad-signature"><Store size={26}/>Superadmin</span>
      <h1>Quản lý các tiệm</h1>
      {!configured && <Alert><AlertDescription>
        Máy chủ chưa có khoá superadmin. Đặt PROVISION_SECRET (ít nhất 32 ký tự) rồi khởi động lại máy chủ.
      </AlertDescription></Alert>}
      <form noValidate onSubmit={submit}>
        {/* Password managers file the key under this name, apart from the shops' "admin" accounts. */}
        <input type="hidden" name="username" autoComplete="username" value="superadmin"/>
        <Field className="gap-2">
          <FieldLabel htmlFor="super-secret">Khoá superadmin</FieldLabel>
          <InputGroup className="h-[46px] rounded-xl">
            <InputGroupInput id="super-secret" name="secret" type={show ? 'text' : 'password'} required
              autoComplete="current-password" disabled={!configured} onInput={clearFormError}/>
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-sm" aria-label={show ? 'Ẩn khoá' : 'Hiện khoá'} onClick={() => setShow(!show)}>
                {show ? <EyeOff/> : <Eye/>}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </Field>
        <Button className="ad-primary" disabled={busy || !configured}>
          {busy ? <Spinner/> : null}{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}{!busy && <ArrowRight/>}
        </Button>
      </form>
    </Card>
  </div></main>;
}

const filters = {
  all: ['Tất cả', () => true],
  setup: ['Chưa cài xong', (shop: Shop) => shop.active && !isReady(shop)],
  ready: ['Đã bật nhận đơn', (shop: Shop) => shop.active && shop.accepting],
  off: ['Đã tắt', (shop: Shop) => !shop.active],
} as const satisfies Record<string, readonly [string, (shop: Shop) => boolean]>;
type Filter = keyof typeof filters;

function Shops({ onSignOut }: { onSignOut: () => void }) {
  const [shops, setShops] = useState<Shop[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [credentials, setCredentials] = useState<Credentials | null>(null);

  const load = async () => setShops(await call<Shop[]>('tenants'));
  /** Run one change, then show the list as the server now has it. Resolves to whether it worked. */
  async function run(work: () => Promise<unknown>, message = '') {
    if (busy) return false;
    setBusy(true);
    clearFormError();
    try {
      await work();
      await load();
      if (message) toast.success(message);
      return true;
    } catch (error) {
      if ((error as Refused).status === 401) onSignOut();
      formError((error as Error).message);
      return false;
    } finally { setBusy(false); }
  }
  useEffect(() => { void run(async () => {}); }, []);

  const enter = (shop: Shop) => run(async () => {
    const { slug } = await call<{ slug: string }>('enter-tenant', { id: shop.id });
    // The shop's admin shows the way back to this page while it was opened from here.
    try { sessionStorage.setItem('tl-operator', '1'); } catch { /* private browsing */ }
    location.assign(adminUrl(slug));
  });

  const all = shops ?? [];
  const term = fold(query.trim());
  const visible = all.filter((shop) => filters[filter][1](shop)
    && fold([shop.name, shop.slug, shop.domain, shop.address, shop.phone].join(' ')).includes(term));
  const sum = (key: 'orders_today' | 'orders_30d' | 'revenue_30d_cents') => all.reduce((total, shop) => total + shop[key], 0);
  const open = all.find((shop) => shop.id === openId);

  return <div className="ad-app sa-app">
    <header className="ad-topbar">
      <span><Store size={18}/><b>Superadmin</b></span>
      <Button size="icon-sm" variant="ghost" aria-label="Đăng xuất superadmin" disabled={busy}
        onClick={() => void call('super-logout', {}).then(onSignOut, (error: Error) => formError(error.message))}><LogOut/></Button>
    </header>
    <main className="ad-content sa-content">
      <div className="ad-page-heading">
        <h1>Các tiệm</h1>
        <div className="ad-action-row">
          <Button variant="outline" disabled={busy} onClick={() => void run(async () => {})}>
            <RefreshCw className={busy ? 'ad-spin' : ''}/>Cập nhật
          </Button>
          <Button className="ad-primary" onClick={() => { clearFormError(); setAdding(true); }}><Plus/>Thêm tiệm</Button>
        </div>
      </div>
      <Waiting onSignOut={onSignOut}/>
      <Card className="ad-totals">
        <Total icon={<Euro size={17}/>} label="Doanh thu 30 ngày" value={money(sum('revenue_30d_cents'))}/>
        <Total icon={<ClipboardList size={17}/>} label="Đơn 30 ngày" value={sum('orders_30d')}/>
        <Total icon={<ShoppingBag size={17}/>} label="Đơn hôm nay" value={sum('orders_today')}/>
        <Total icon={<Store size={17}/>} label="Tiệm đang bật" value={all.filter((shop) => shop.active).length + ' / ' + all.length}/>
      </Card>
      <div className="sa-toolbar">
        <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)}>
          <TabsList variant="line" className="ad-order-tabs" aria-label="Lọc tiệm">
            {(Object.keys(filters) as Filter[]).map((key) => <TabsTrigger key={key} value={key}>
              {filters[key][0]}<b>{all.filter(filters[key][1]).length}</b>
            </TabsTrigger>)}
          </TabsList>
        </Tabs>
        <SearchField className="ad-search" placeholder="Tìm tên, mã, tên miền, SĐT…" value={query}
          onChange={(event) => setQuery(event.target.value)}/>
      </div>
      {!shops ? (busy ? <Skeleton role="status" aria-label="Đang tải danh sách tiệm" className="h-48"/> : null)
        : visible.length ? <ul className="sa-list">
          {visible.map((shop) => <ShopRow key={shop.id} shop={shop} busy={busy} onOpen={() => setOpenId(shop.id)} onEnter={() => void enter(shop)}/>)}
        </ul>
        : <Empty className="ad-surface gap-2"><Search size={26}/><EmptyTitle>Không có tiệm nào khớp</EmptyTitle>
          <EmptyDescription>Thử từ khoá hoặc bộ lọc khác.</EmptyDescription></Empty>}
      <Alerts/>
      <p className="ad-muted sa-note">Doanh thu chỉ tính các đơn đã hoàn tất, giống báo cáo trong trang quản trị của tiệm.</p>
    </main>
    {adding && <AddShop shops={all} busy={busy} run={run} close={() => setAdding(false)} onCreated={setCredentials}/>}
    {open && <ShopDetail key={open.id} shop={open} shops={all} busy={busy} run={run} close={() => setOpenId(null)}
      onEnter={() => void enter(open)} onCredentials={setCredentials}/>}
    {credentials && <CredentialsDialog {...credentials} close={() => setCredentials(null)}/>}
  </div>;
}

/** Shops that leave a guest without an answer, for a call. Their own phones have been ringing for five minutes by then. */
function Waiting({ onSignOut }: { onSignOut: () => void }) {
  const { data: shops, problem } = useLive<Unanswered[]>('super-waiting', 30_000, []);
  const now = useNow();
  useEffect(() => { if (problem === 'signed-out') onSignOut(); }, [problem, onSignOut]);
  if (!shops.length) return null;
  return <section className="sa-waiting" role="status">
    <h2>Chưa ai nhận đơn</h2>
    <ul>{shops.map((shop) => <li key={shop.id}>
      <div><b>{shop.name}</b>
        <span>{shop.orders} đơn · {shop.requested ? 'hẹn lấy ' + dayAndTime(shop.requested) : 'khách chờ ' + span((now - Date.parse(shop.since)) / 60_000)}</span></div>
      {shop.phone && <Button asChild><a href={'tel:' + shop.phone}><Phone/>Gọi tiệm</a></Button>}
    </li>)}</ul>
  </section>;
}

const alertHints: Partial<Record<PushState, string>> = {
  blocked: 'Trình duyệt đang chặn thông báo của trang này. Hãy cho phép rồi mở lại trang.',
  unsupported: 'Trình duyệt này không báo được khi đã đóng trang.',
  install: 'Trên iPhone: bấm Chia sẻ, chọn Thêm vào MH chính, rồi mở trang từ biểu tượng đó.',
};
/** The operator's own phone, told when a shop does not answer. */
function Alerts() {
  const { state, busy, toggle } = usePush(true, OPERATOR);
  return <Label className="sa-alerts">
    <BellRing aria-hidden/>
    <span><b>Báo cho máy này</b><small>{alertHints[state] ?? 'Khi có tiệm để khách chờ quá 5 phút hoặc lỡ đơn.'}</small></span>
    {state !== 'install' && <Switch checked={state === 'on'} disabled={busy || (state !== 'on' && state !== 'off')} onCheckedChange={() => void toggle()} aria-label="Báo cho máy này"/>}
  </Label>;
}

const Total = ({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) =>
  <div className="ad-total"><div>{icon}{label}</div><strong>{value}</strong></div>;

const closed = {
  off: ['done', 'Chưa nhận đơn'], paused: ['new', 'Đang tạm ngưng'], holiday: ['new', 'Hôm nay nghỉ'], hours: ['new', 'Ngoài giờ nhận đơn'],
} as const;
function Status({ shop }: { shop: Shop }) {
  const [tone, label] = !shop.active ? ['cancelled', 'Đã tắt']
    : shop.acceptingNow ? ['ready', 'Đang nhận đơn']
    : closed[shop.closedReason ?? 'off'];
  return <Badge variant="secondary" className={'ad-badge ad-' + tone}><i/>{label}</Badge>;
}

function ShopRow({ shop, busy, onOpen, onEnter }: { shop: Shop; busy: boolean; onOpen: () => void; onEnter: () => void }) {
  const ready = doneSteps(shop);
  return <li className="sa-shop" data-off={!shop.active || undefined}>
    <div className="sa-shop-name">
      <h2>{shop.name}</h2>
      <p>{shop.domain ?? shop.slug}{shop.flagship && <span> · Tiệm gốc</span>}</p>
    </div>
    <div className="sa-shop-status">
      <Status shop={shop}/>
      {shop.missed_30d > 0 && <Badge variant="secondary" className="ad-badge ad-cancelled">Lỡ {shop.missed_30d} đơn</Badge>}
      {shop.reservations && <Badge variant="secondary" className="ad-badge">Đặt bàn</Badge>}
    </div>
    <div className="sa-setup">
      <span>{ready === stepKeys.length ? 'Đã cài xong' : 'Cài đặt ' + ready + '/' + stepKeys.length + ' bước'}</span>
      <progress max={stepKeys.length} value={ready} aria-label={'Cài đặt ' + shop.name}/>
    </div>
    <dl className="sa-numbers">
      <div><dt>Hôm nay</dt><dd>{shop.orders_today}</dd></div>
      <div><dt>30 ngày</dt><dd>{shop.orders_30d} đơn</dd></div>
      <div><dt>Doanh thu</dt><dd>{money(shop.revenue_30d_cents)}</dd></div>
    </dl>
    <div className="sa-shop-actions">
      <Button variant="outline" disabled={busy || !shop.active} onClick={onEnter}><LogIn/>Mở quản trị</Button>
      <Button variant="ghost" size="icon" className="ad-edit-button" aria-label={'Chi tiết ' + shop.name}
        onClick={() => { clearFormError(); onOpen(); }}><Pencil/></Button>
    </div>
  </li>;
}

type Run = (work: () => Promise<unknown>, message?: string) => Promise<boolean>;

function AddShop({ shops, busy, run, close, onCreated }: {
  shops: Shop[]; busy: boolean; run: Run; close: () => void; onCreated: (credentials: Credentials) => void;
}) {
  const [value, setValue] = useState({ name: '', slug: '', address: '', phone: '', domain: '' });
  const [slugEdited, setSlugEdited] = useState(false);
  const [source, setSource] = useState('');
  const set = (patch: Partial<typeof value>) => { clearFormError(); setValue({ ...value, ...patch }); };
  const field = (key: keyof typeof value) => ({ value: value[key], onChange: (event: { target: { value: string } }) => set({ [key]: event.target.value }) });
  async function submit(event: FormEvent) {
    event.preventDefault();
    let created: { slug: string; adminPassword: string } | undefined;
    let copied = !source;
    await run(async () => {
      created = await call<{ slug: string; adminPassword: string }>('provision-tenant', value);
      // The password is shown only once, so a failing menu copy must not hide it.
      if (source) copied = await call('seed-menu', { target: created.slug, source }).then(() => true, () => false);
    });
    if (!created) return;
    close();
    onCreated({ title: 'Đã tạo tiệm ' + value.name.trim(), slug: created.slug, password: created.adminPassword });
    if (!copied) toast.error('Đã tạo tiệm nhưng chưa chép được thực đơn. Mở chi tiết tiệm để chép lại.');
  }
  const sources = shops.filter((shop) => shop.menu_items > 0);
  return <Modal title="Thêm tiệm" close={() => { if (!busy) close(); }}><form onSubmit={submit}>
    <div className="ad-editor-body">
      <Label>Tên tiệm *<Input required minLength={2} maxLength={120} autoFocus value={value.name} placeholder="Ví dụ: Phở Hà Nội"
        onChange={(event) => set({ name: event.target.value, ...(slugEdited ? {} : { slug: slugOf(event.target.value) }) })}/></Label>
      <Label>Mã tiệm *<Input required maxLength={63} autoCapitalize="none" spellCheck={false} value={value.slug}
        onChange={(event) => { setSlugEdited(true); set({ slug: event.target.value.toLowerCase() }); }}/>
        <small className="ad-muted">Nằm trong đường dẫn của tiệm và không đổi được về sau.</small></Label>
      <Label>Địa chỉ<Input maxLength={300} autoComplete="off" {...field('address')}/></Label>
      <div className="ad-form-grid">
        <Label>Số điện thoại<Input type="tel" maxLength={40} autoComplete="off" {...field('phone')}/></Label>
        <Label>Tên miền riêng<Input maxLength={255} autoCapitalize="none" spellCheck={false} placeholder="pho-hanoi.de" {...field('domain')}/></Label>
      </div>
      <Label>Thực đơn ban đầu<MenuSource optional shops={sources} value={source} onChange={setSource}/></Label>
    </div>
    <footer>
      <Button type="button" className="ad-outline" disabled={busy} onClick={close}>Hủy bỏ</Button>
      <Button className="ad-primary" disabled={busy}>{busy && <Spinner/>}{busy ? 'Đang tạo…' : 'Tạo tiệm'}</Button>
    </footer>
  </form></Modal>;
}

/** Radix selects cannot hold an empty value, so "no menu" travels as `none`. */
function MenuSource({ shops, value, onChange, optional = false }: {
  shops: Shop[]; value: string; onChange: (slug: string) => void; optional?: boolean;
}) {
  return <Select value={value || (optional ? 'none' : '')} onValueChange={(slug) => onChange(slug === 'none' ? '' : slug)}>
    <SelectTrigger className="w-full" aria-label="Chép thực đơn từ tiệm"><SelectValue placeholder="Chép thực đơn từ tiệm…"/></SelectTrigger>
    <SelectContent>
      {optional && <SelectItem value="none">Để trống</SelectItem>}
      {shops.map((shop) => <SelectItem key={shop.id} value={shop.slug}>{optional && 'Chép từ '}{shop.name} ({shop.menu_items} món)</SelectItem>)}
    </SelectContent>
  </Select>;
}

function ShopDetail({ shop, shops, busy, run, close, onEnter, onCredentials }: {
  shop: Shop; shops: Shop[]; busy: boolean; run: Run; close: () => void; onEnter: () => void;
  onCredentials: (credentials: Credentials) => void;
}) {
  const [name, setName] = useState(shop.name);
  const [domain, setDomain] = useState(shop.domain ?? '');
  const [source, setSource] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  const changed = name.trim() !== shop.name || domain.trim() !== (shop.domain ?? '');
  const update = (patch: object, message: string) => run(() => call('update-tenant', { id: shop.id, ...patch }), message);
  const resetPassword = () => run(async () => {
    const { slug, adminPassword } = await call<{ slug: string; adminPassword: string }>('reset-tenant-admin', { id: shop.id });
    onCredentials({ title: 'Mật khẩu mới của ' + shop.name, slug, password: adminPassword });
  });
  const facts = [
    shop.menu_items + ' món', shop.orders + ' đơn từ trước đến nay',
    shop.last_order_at ? 'đơn gần nhất ' + berlinTime(shop.last_order_at) : '',
    shop.missed_30d ? 'lỡ ' + shop.missed_30d + ' đơn trong 30 ngày qua' : '',
  ].filter(Boolean).join(' · ');

  if (confirm !== null) return <Modal title={'Xoá ' + shop.name} close={() => { if (!busy) setConfirm(null); }}>
    <form onSubmit={(event) => {
      event.preventDefault();
      void run(() => call('deprovision-tenant', { id: shop.id, confirm }), 'Đã xoá ' + shop.name + '.').then((ok) => { if (ok) close(); });
    }}>
      <div className="ad-editor-body">
        <p className="sa-text">Toàn bộ thực đơn, đơn hàng, đặt bàn, ảnh và trang nội dung của tiệm sẽ bị xoá và không khôi phục được.
          Nếu chỉ muốn ngừng tạm thời, hãy tắt tiệm.</p>
        <Label>Nhập mã tiệm “{shop.slug}” để xác nhận
          <Input autoFocus autoComplete="off" autoCapitalize="none" spellCheck={false} value={confirm} onChange={(event) => setConfirm(event.target.value)}/>
        </Label>
      </div>
      <footer>
        <Button type="button" className="ad-outline" disabled={busy} onClick={() => setConfirm(null)}>Quay lại</Button>
        <Button variant="destructive" disabled={busy || confirm !== shop.slug}><Trash2/>Xoá vĩnh viễn</Button>
      </footer>
    </form>
  </Modal>;

  return <Modal title={shop.name} close={() => { if (!busy) close(); }}>
    <form onSubmit={(event) => { event.preventDefault(); void update({ name: name.trim(), domain: domain.trim() }, 'Đã lưu ' + name.trim() + '.'); }}>
      <div className="ad-editor-body">
        <p className="sa-text">{facts}</p>
        <div className="sa-links">
          <Button type="button" variant="outline" disabled={busy || !shop.active} onClick={onEnter}><LogIn/>Mở quản trị</Button>
          {shop.active && <Button asChild variant="outline"><a href={orderUrl(shop.slug)} target="_blank" rel="noopener">Trang đặt món<ArrowUpRight/></a></Button>}
        </div>
        <section className="sa-section"><h3>Cài đặt ban đầu</h3>
          <ul className="sa-steps">{stepKeys.map((step) => <li key={step} data-done={shop.setup[step] || undefined}>
            {shop.setup[step] ? <Check aria-label="Đã xong"/> : <Circle aria-label="Chưa xong"/>}{steps[step]}
          </li>)}</ul>
          {!shop.menu_items && <div className="sa-copy">
            <MenuSource shops={shops.filter((other) => other.id !== shop.id && other.menu_items > 0)} value={source} onChange={setSource}/>
            <Button type="button" variant="outline" disabled={busy || !source}
              onClick={() => void run(() => call('seed-menu', { target: shop.id, source }), 'Đã chép thực đơn.')}>Chép</Button>
          </div>}
        </section>
        <section className="sa-section"><h3>Thông tin</h3>
          <Label>Tên tiệm<Input required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)}/></Label>
          <Label>Tên miền riêng<Input maxLength={255} autoCapitalize="none" spellCheck={false} placeholder="Chưa có" value={domain}
            onChange={(event) => setDomain(event.target.value)}/></Label>
        </section>
        <section className="sa-section"><h3>Quyền truy cập</h3><div className="sa-links">
          <ConfirmDelete title={'Cấp mật khẩu mới cho ' + shop.name + '?'} action="Cấp mật khẩu mới"
            description="Mật khẩu cũ hết hiệu lực ngay và mọi thiết bị đang đăng nhập của tiệm bị đăng xuất."
            onConfirm={() => void resetPassword()}>
            <Button type="button" variant="outline" disabled={busy}><KeyRound/>Cấp mật khẩu mới</Button>
          </ConfirmDelete>
          {!shop.flagship && <>
            {shop.active ? <ConfirmDelete title={'Tắt ' + shop.name + '?'} action="Tắt tiệm"
              description="Trang đặt món và trang quản trị của tiệm ngừng hoạt động cho tới khi bật lại. Dữ liệu được giữ nguyên."
              onConfirm={() => void update({ active: false }, 'Đã tắt ' + shop.name + '.')}>
              <Button type="button" variant="outline" disabled={busy}><Power/>Tắt tiệm</Button>
            </ConfirmDelete>
              : <Button type="button" variant="outline" disabled={busy} onClick={() => void update({ active: true }, 'Đã bật ' + shop.name + '.')}><Power/>Bật lại tiệm</Button>}
            <Button type="button" variant="outline" className="sa-delete" disabled={busy} onClick={() => { clearFormError(); setConfirm(''); }}>
              <Trash2/>Xoá tiệm
            </Button>
          </>}
        </div></section>
      </div>
      <footer>
        <Button type="button" className="ad-outline" disabled={busy} onClick={close}>Đóng</Button>
        <Button className="ad-primary" disabled={busy || !changed}>{busy && <Spinner/>}Lưu thay đổi</Button>
      </footer>
    </form>
  </Modal>;
}

function CredentialsDialog({ title, slug, password, close }: Credentials & { close: () => void }) {
  const link = location.origin + adminUrl(slug);
  const rows = [['Trang quản trị', link], ['Tài khoản', 'admin'], ['Mật khẩu', password]];
  return <Modal title={title} close={close}>
    <div className="ad-editor-body">
      <p className="sa-text">Mật khẩu chỉ hiện một lần. Chép lại rồi gửi riêng cho chủ tiệm; họ đổi được trong mục Cài đặt.</p>
      <dl className="sa-credentials">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </div>
    <footer>
      <Button type="button" className="ad-outline" onClick={() => void copy(rows.map((row) => row.join(': ')).join('\n'), 'Đã chép thông tin đăng nhập.')}><Copy/>Chép tất cả</Button>
      <Button type="button" className="ad-primary" onClick={close}>Đã lưu xong</Button>
    </footer>
  </Modal>;
}
