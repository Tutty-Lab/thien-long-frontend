import { useEffect, useState, type ReactNode } from 'react';
import { BadgeEuro, BadgePercent, ChevronRight, CircleSlash, CopyPlus, Gift, Plus, Tag, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { ConfirmDelete } from '@/components/ConfirmDelete';
import { EuroInput } from '@/components/EuroInput';
import { RowButton } from '@/components/RowButton';
import { SearchField } from '@/components/SearchField';
import { Sheet } from '@/components/Sheet';
import { api, ApiFailure } from '@/lib/api';
import { formError } from '@/lib/feedback';
import { money } from './admin-data';
import { Toggle } from './AdminSettings';
import type { PromotionInput } from './domain/admin-contracts';
import { berlinParts, covers } from './domain/promotions';
import seed from './data/preview-menu.json';

type Kind = PromotionInput['type'];
/** `type` is null until the owner has picked one, and `free_delivery` on rows from an older version, which never applied. */
type Promo = Omit<PromotionInput, 'type'> & { type: Kind | 'free_delivery' | null; used: number };
type Dish = { id: string; name: string; category: string; price_cents?: number; hidden?: boolean };

const KINDS: Record<Kind, { name: string; hint: string; Icon: LucideIcon }> = {
  cart_percent: { name: 'Giảm % cả đơn', hint: 'Ví dụ: giảm 10% cho đơn từ 20 €', Icon: BadgePercent },
  cart_amount: { name: 'Giảm tiền cả đơn', hint: 'Ví dụ: giảm 5 € cho đơn từ 40 €', Icon: BadgeEuro },
  item_percent: { name: 'Giảm % một số món', hint: 'Ví dụ: giảm 20% món tráng miệng', Icon: Tag },
  bogo: { name: 'Mua 1 tặng 1', hint: 'Món rẻ hơn miễn phí hoặc nửa giá', Icon: CopyPlus },
  free_item: { name: 'Tặng món', hint: 'Ví dụ: đơn từ 30 € tặng một nem cuốn', Icon: Gift },
};
const kindOf = (promo: Promo): Kind | null => (promo.type && promo.type in KINDS ? (promo.type as Kind) : null);
const wholeOrder = (type: Kind) => type.startsWith('cart_');
const DAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const MAX_GIFTS = 10;
const PAGE = 40;
const DAY = 86_400_000;

const folded = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd');
const flip = <T,>(list: T[], entry: T) => (list.includes(entry) ? list.filter((x) => x !== entry) : [...list, entry]);
const euros = (cents: number) => (cents % 100 ? money(cents) : cents / 100 + ' €');
const shortDate = (day: string) => day.slice(8, 10) + '.' + day.slice(5, 7) + '.';
const daysText = (days: number[]) => {
  const [first, ...rest] = [...days].sort((a, b) => a - b), last = rest.at(-1) ?? first;
  if (days.length === 7) return 'Mỗi ngày';
  return days.length > 2 && last - first === days.length - 1 ? DAYS[first] + '–' + DAYS[last] : [first, ...rest].map((day) => DAYS[day]).join(', ');
};

const blank = (): Promo => ({
  id: crypto.randomUUID(), name: '', description: '', type: null, percent: 10, amount_cents: 0, min_order_cents: 0, dishes: [], categories: [],
  orderMode: 'any', customer: 'any', oncePerCustomer: false, display: 'always', days: [0, 1, 2, 3, 4], fromTime: '11:00', toTime: '15:00',
  startsOn: null, endsOn: null, maxUses: null, coupon: '', active: true, used: 0,
});
const SEED: Promo[] = [
  { ...blank(), name: '15 % Rabatt', type: 'cart_percent', percent: 15, min_order_cents: 1500, display: 'limited', used: 128 },
  { ...blank(), name: '2 für 1', type: 'bogo', percent: 100, dishes: [seed[1].id], endsOn: '2099-12-31', used: 54 },
  { ...blank(), name: '5 € Rabatt', type: 'cart_amount', amount_cents: 500, min_order_cents: 4000, coupon: 'WILLKOMMEN', maxUses: 50, used: 9, active: false },
];

/** A name for guests until the owner writes one: German, as it also shows on the receipt. */
const suggested = (promo: Promo) => {
  switch (kindOf(promo)) {
    case 'cart_amount': return euros(promo.amount_cents) + ' Rabatt';
    case 'bogo': return promo.percent < 100 ? 'Zweites zum halben Preis' : '2 für 1';
    case 'free_item': return 'Gratis dazu';
    default: return promo.percent + ' % Rabatt';
  }
};
/** The dishes and categories an offer is about, as far as they are on the menu. */
const things = (promo: Promo, menu: Dish[]) => [
  ...promo.categories.filter((name) => menu.some((x) => x.category === name)),
  ...menu.filter((x) => promo.dishes.includes(x.id)).map((x) => x.name),
];
/** One condition stays on one line. */
const whole = (text: string) => text.replaceAll(' ', '\u00a0');
const listed = (names: string[]) => names.slice(0, 2).join(', ') + (names.length > 2 ? ' và ' + (names.length - 2) + ' món khác' : '');

function rule(promo: Promo, menu: Dish[]) {
  const names = listed(things(promo, menu)), about = names && ': ' + names;
  const what = {
    cart_percent: 'Giảm ' + promo.percent + '% cả đơn',
    cart_amount: 'Giảm ' + euros(promo.amount_cents) + ' cả đơn',
    item_percent: 'Giảm ' + promo.percent + '%' + about,
    bogo: (promo.percent < 100 ? 'Món thứ hai nửa giá' : 'Mua 1 tặng 1') + about,
    free_item: 'Tặng ' + (names || 'món'),
  };
  const kind = kindOf(promo);
  return kind ? what[kind] + (promo.min_order_cents ? ' · ' + whole('đơn từ ' + euros(promo.min_order_cents)) : '') : 'Loại cũ, chưa từng được áp dụng';
}
const conditions = (promo: Promo) => [
  promo.coupon && 'Mã ' + promo.coupon,
  promo.display === 'limited' && daysText(promo.days) + ' ' + promo.fromTime + '–' + promo.toTime,
  promo.endsOn && 'đến ' + shortDate(promo.endsOn),
  promo.customer === 'new' && 'khách mới',
  promo.customer === 'returning' && 'khách quen',
  promo.oncePerCustomer && 'mỗi khách một lần',
  promo.orderMode === 'pickup' && 'tự đến lấy',
  promo.maxUses ? 'đã dùng ' + promo.used + '/' + promo.maxUses : promo.used > 0 && 'đã dùng ' + promo.used + ' lần',
].filter((x) => !!x).map((x) => whole(x as string)).join(' · ');
/** Why an offer that is switched on does nothing. */
function stuck(promo: Promo, menu: Dish[]) {
  const kind = kindOf(promo), today = berlinParts().date;
  if (!kind) return 'Chọn loại khác';
  if (!wholeOrder(kind) && !things(promo, menu).length) return 'Món đã bị xoá, chọn món khác';
  if (promo.endsOn && promo.endsOn < today) return 'Đã hết hạn';
  if (promo.maxUses && promo.used >= promo.maxUses) return 'Đã dùng hết';
  return promo.startsOn && promo.startsOn > today ? 'Bắt đầu ' + shortDate(promo.startsOn) : '';
}

const center = (chip: HTMLElement | null) => chip?.scrollIntoView({ block: 'nearest', inline: 'center' });

/** Whole categories or single dishes; of the free ones a guest picks one in the basket, so that list stays short. */
function DishPicker({ menu, gift, value, change, close }: {
  menu: Dish[]; gift: boolean; value: Pick<Promo, 'dishes' | 'categories'>; change: (next: Pick<Promo, 'dishes' | 'categories'>) => void; close: () => void;
}) {
  const { dishes, categories } = value;
  const all = [...new Set(menu.map((x) => x.category))];
  const [category, setCategory] = useState(categories.find((x) => all.includes(x)) ?? menu.find((x) => dishes.includes(x.id))?.category ?? all[0]);
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const term = folded(query.trim());
  const found = menu.filter((x) => (term ? folded(x.name).includes(term) : x.category === category));
  const full = gift && dishes.length >= MAX_GIFTS;
  const flipAll = () => change({ categories: flip(categories, category), dishes: dishes.filter((id) => menu.find((x) => x.id === id)?.category !== category) });
  return (
    <Sheet title={gift ? 'Món được tặng' : 'Món được giảm'} description={gift ? 'Khách chọn một món trong số này. Tối đa ' + MAX_GIFTS + ' món.' : undefined} close={close}>
      <SearchField className="ow-search" placeholder="Tìm món" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}/>
      {!term && (
        <div className="ow-scroll-chips" role="group" aria-label="Danh mục">
          {all.map((name) => (
            <button type="button" key={name} ref={category === name ? center : undefined} aria-pressed={category === name} onClick={() => { setCategory(name); setShown(PAGE); }}>
              {name}{menu.some((x) => x.category === name && covers(value, x)) && <i aria-label="có món đã chọn"/>}
            </button>
          ))}
        </div>
      )}
      <ul className="ow-switches">
        {!gift && !term && (
          <li>
            <label>
              <Checkbox aria-label={'Cả danh mục ' + category} checked={categories.includes(category)} onCheckedChange={flipAll}/>
              <span><b>Cả danh mục {category}</b><small>Tính cả món thêm sau này</small></span>
            </label>
          </li>
        )}
        {found.slice(0, shown).map((x) => {
          const inside = categories.includes(x.category), on = inside || dishes.includes(x.id);
          return (
            <li key={x.id}>
              <label>
                <Checkbox aria-label={x.name} checked={on} disabled={inside || (full && !on)} onCheckedChange={() => change({ categories, dishes: flip(dishes, x.id) })}/>
                <span><b>{x.name}</b><small>{[term && x.category, x.price_cents && money(x.price_cents)].filter(Boolean).join(' · ')}</small></span>
              </label>
            </li>
          );
        })}
      </ul>
      {!found.length && <p className="ow-hint">Không có món nào khớp.</p>}
      {found.length > shown && <Button variant="outline" className="ow-wide" onClick={() => setShown(shown + PAGE)}>Xem thêm ({found.length - shown} món)</Button>}
      <div className="ow-sort-save"><Button className="ow-wide" onClick={close}>Xong</Button></div>
    </Sheet>
  );
}

/** A condition that asks for more once it is switched on. */
const Condition = ({ title, hint, on, change, children }: { title: string; hint: string; on: boolean; change: (on: boolean) => void; children?: ReactNode }) => (
  <div className="ow-condition">
    <Toggle title={title} hint={hint} checked={on} change={change}/>
    {on && children}
  </div>
);

function Editor({ start, isNew, menu, busy, save, remove, close }: {
  start: Promo; isNew: boolean; menu: Dish[]; busy: boolean; save: (promo: PromotionInput) => void; remove: () => void; close: () => void;
}) {
  const [promo, setPromo] = useState(start);
  // Switched on before there is a value; switched off, what was typed stays in case it was a slip.
  const [on, setOn] = useState({ dates: !!(start.startsOn || start.endsOn), coupon: !!start.coupon, maxUses: !!start.maxUses });
  const [named, setNamed] = useState(!isNew);
  const [picking, setPicking] = useState(false);
  const set = (change: Partial<Promo>) => setPromo({ ...promo, ...change });
  const kind = kindOf(promo);
  if (!kind)
    return (
      <Sheet title={isNew ? 'Khuyến mãi mới' : promo.name} description="Chọn loại khuyến mãi." close={close}>
        <ul className="ow-rows ow-kinds">
          {(Object.keys(KINDS) as Kind[]).map((type) => {
            const { name, hint, Icon } = KINDS[type];
            return <li key={type}><RowButton onClick={() => set({ type, percent: type === 'bogo' ? 100 : promo.percent === 100 ? 10 : promo.percent || 10 })}><i aria-hidden><Icon/></i><span><b>{name}</b><small>{hint}</small></span><ChevronRight aria-hidden/></RowButton></li>;
          })}
        </ul>
        {!isNew && <Remove {...{ busy, remove }}/>}
      </Sheet>
    );

  const gift = kind === 'free_item';
  const chosen = things(gift ? { ...promo, categories: [] } : promo, menu);
  const name = named ? promo.name : suggested(promo);
  const finish = () => {
    const missing =
      (kind === 'cart_percent' || kind === 'item_percent') && !(promo.percent >= 1 && promo.percent <= 100) ? 'Nhập mức giảm từ 1 đến 100%.'
      : kind === 'cart_amount' && !promo.amount_cents ? 'Nhập số tiền giảm.'
      : !wholeOrder(kind) && !chosen.length ? (gift ? 'Chọn món để tặng.' : 'Chọn món được giảm.')
      : gift && !promo.min_order_cents ? 'Nhập đơn từ bao nhiêu thì được tặng.'
      : name.trim().length < 2 ? 'Nhập tên khách sẽ thấy.'
      : promo.display === 'limited' && !promo.days.length ? 'Chọn ít nhất một ngày trong tuần.'
      : promo.display === 'limited' && !(promo.fromTime < promo.toTime) ? 'Giờ kết thúc phải sau giờ bắt đầu.'
      : on.dates && !promo.startsOn && !promo.endsOn ? 'Chọn ngày bắt đầu hoặc ngày kết thúc.'
      : on.dates && promo.startsOn && promo.endsOn && promo.startsOn > promo.endsOn ? 'Ngày kết thúc phải sau ngày bắt đầu.'
      : on.coupon && !promo.coupon.trim() ? 'Nhập mã khuyến mãi.'
      : on.maxUses && !promo.maxUses ? 'Nhập số lượt được dùng.'
      : '';
    if (missing) return formError(missing);
    const { used: _, ...rest } = promo;
    save({
      ...rest, type: kind, name: name.trim(),
      dishes: wholeOrder(kind) ? [] : promo.dishes,
      categories: wholeOrder(kind) || gift ? [] : promo.categories,
      startsOn: on.dates ? promo.startsOn : null, endsOn: on.dates ? promo.endsOn : null,
      maxUses: on.maxUses ? promo.maxUses : null, coupon: on.coupon ? promo.coupon.trim().toUpperCase() : '',
    });
  };
  const number = (value: number | null, change: (value: number) => void, max: number) => (
    <Input type="number" inputMode="numeric" min={1} max={max} value={value || ''} onChange={(e) => change(Math.min(max, Math.max(0, Math.trunc(Number(e.target.value)))))}/>
  );
  return (
    <Sheet title={KINDS[kind].name} close={close}>
      {kind === 'bogo' && (
        <div className="ow-chips ow-chips-2" role="group" aria-label="Món rẻ hơn">
          {([[100, 'Món rẻ hơn miễn phí'], [50, 'Món rẻ hơn nửa giá']] as const).map(([percent, text]) => (
            <button type="button" key={percent} aria-pressed={promo.percent === percent} onClick={() => set({ percent })}>{text}</button>
          ))}
        </div>
      )}
      {!wholeOrder(kind) && (
        <div className="ow-field ow-pick">
          <span id="promo-dishes">{gift ? 'Món tặng' : 'Áp dụng cho'}</span>
          <RowButton aria-labelledby="promo-dishes promo-chosen" onClick={() => setPicking(true)}>
            <span id="promo-chosen" className={chosen.length ? undefined : 'none'}>{listed(chosen) || 'Chọn món'}</span><ChevronRight aria-hidden/>
          </RowButton>
        </div>
      )}
      <div className="ow-pair">
        {(kind === 'cart_percent' || kind === 'item_percent') && <Label className="ow-field">Giảm (%){number(promo.percent, (percent) => set({ percent }), 100)}</Label>}
        {kind === 'cart_amount' && <Label className="ow-field">Giảm (€)<EuroInput cents={promo.amount_cents} change={(amount_cents) => set({ amount_cents })}/></Label>}
        <Label className="ow-field">Đơn từ (€)<EuroInput cents={promo.min_order_cents} change={(min_order_cents) => set({ min_order_cents })} placeholder={gift ? '30' : 'Mọi đơn'}/></Label>
      </div>
      <Label className="ow-field">
        Tên khách thấy
        <Input maxLength={60} value={name} onChange={(e) => { setNamed(true); set({ name: e.target.value }); }}/>
        <small>Nên viết tiếng Đức. Tên này cũng in trên đơn.</small>
      </Label>

      <section className="ow-conditions" aria-label="Điều kiện">
        <h3>Điều kiện <small>không bắt buộc</small></h3>
        <Condition title="Chỉ trong khung giờ" hint="Ví dụ: bữa trưa, thứ Hai đến thứ Sáu" on={promo.display === 'limited'} change={(limited) => set({ display: limited ? 'limited' : 'always' })}>
          <div className="ow-chips ow-chips-7" role="group" aria-label="Ngày trong tuần">
            {DAYS.map((day, index) => <button type="button" key={day} aria-pressed={promo.days.includes(index)} onClick={() => set({ days: flip(promo.days, index) })}>{day}</button>)}
          </div>
          <div className="ow-pair">
            <Label className="ow-field">Từ giờ<Input type="time" value={promo.fromTime} onChange={(e) => set({ fromTime: e.target.value })}/></Label>
            <Label className="ow-field">Đến giờ<Input type="time" value={promo.toTime} onChange={(e) => set({ toTime: e.target.value })}/></Label>
          </div>
        </Condition>
        <Condition title="Có thời hạn" hint="Tự dừng sau ngày cuối" on={on.dates} change={(dates) => {
          setOn({ ...on, dates });
          if (dates && !promo.startsOn && !promo.endsOn) set({ endsOn: berlinParts(new Date(Date.now() + 14 * DAY)).date });
        }}>
          <div className="ow-pair">
            <Label className="ow-field">Từ ngày<Input type="date" value={promo.startsOn ?? ''} onChange={(e) => set({ startsOn: e.target.value || null })}/></Label>
            <Label className="ow-field">Hết ngày<Input type="date" value={promo.endsOn ?? ''} onChange={(e) => set({ endsOn: e.target.value || null })}/></Label>
          </div>
        </Condition>
        <Condition title="Phải nhập mã" hint="Không hiện trên trang, khách nhập khi đặt" on={on.coupon} change={(coupon) => setOn({ ...on, coupon })}>
          <Label className="ow-field">Mã<Input maxLength={40} autoCapitalize="characters" autoComplete="off" spellCheck={false} value={promo.coupon} placeholder="WILLKOMMEN" onChange={(e) => set({ coupon: e.target.value.toUpperCase() })}/></Label>
        </Condition>
        <Condition title="Giới hạn số lượt" hint={promo.used ? 'Đã dùng ' + promo.used + ' lượt' : 'Tự dừng khi dùng hết'} on={on.maxUses} change={(maxUses) => setOn({ ...on, maxUses })}>
          <Label className="ow-field">Số lượt cho tất cả khách{number(promo.maxUses, (maxUses) => set({ maxUses: maxUses || null }), 1_000_000)}</Label>
        </Condition>
        <Condition title="Mỗi khách một lần" hint="Nhận ra khách qua số điện thoại" on={promo.oncePerCustomer} change={(oncePerCustomer) => set({ oncePerCustomer })}/>
        <Condition title="Chỉ đơn tự đến lấy" hint="Không tính khi khách gọi món tại bàn" on={promo.orderMode === 'pickup'} change={(pickup) => set({ orderMode: pickup ? 'pickup' : 'any' })}/>
        <div className="ow-chips ow-chips-3" role="group" aria-label="Dành cho khách nào">
          {([['any', 'Mọi khách'], ['new', 'Khách mới'], ['returning', 'Khách quen']] as const).map(([customer, text]) => (
            <button type="button" key={customer} aria-pressed={promo.customer === customer} onClick={() => set({ customer })}>{text}</button>
          ))}
        </div>
      </section>
      {!isNew && <Remove {...{ busy, remove }}/>}
      <div className="ow-sort-save"><Button className="ow-wide" disabled={busy} onClick={finish}>{busy ? 'Đang lưu…' : 'Lưu khuyến mãi'}</Button></div>
      {picking && <DishPicker menu={menu} gift={gift} value={gift ? { dishes: promo.dishes, categories: [] } : promo} change={set} close={() => setPicking(false)}/>}
    </Sheet>
  );
}

const Remove = ({ busy, remove }: { busy: boolean; remove: () => void }) => (
  <ConfirmDelete title="Xóa khuyến mãi này?" onConfirm={remove}>
    <Button variant="ghost" className="ow-wide danger" disabled={busy}>Xóa khuyến mãi</Button>
  </ConfirmDelete>
);

export function AdminPromotions({ preview }: { preview: boolean }) {
  const [promos, setPromos] = useState<Promo[] | null>(preview ? SEED : null);
  const [menu, setMenu] = useState<Dish[]>(preview ? seed : []);
  const [editing, setEditing] = useState<{ promo: Promo; isNew: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (preview) return;
    let live = true;
    Promise.all([api<Promo[]>('admin-promotions'), api<Dish[]>('admin-menu')])
      .then(([list, dishes]) => { if (live) { setMenu(dishes.filter((x) => !x.hidden)); setPromos(list); } })
      .catch((e: Error) => { if (live) { formError(e.message); setPromos([]); } });
    return () => { live = false; };
  }, [preview]);

  const send = async (method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', body: unknown, next: (list: Promo[]) => Promo[], said: string) => {
    setBusy(true);
    try {
      if (!preview) await api('admin-promotions', method, body);
      setPromos((list) => next(list ?? []));
      setEditing(null);
      toast.success(preview ? 'Bản xem thử, không lưu lại.' : said);
    } catch (e) {
      formError(e instanceof ApiFailure && e.reason === 'dishes' ? 'Món đã chọn không còn trong thực đơn.' : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (!promos) return <Skeleton role="status" aria-label="Đang tải khuyến mãi" className="h-40 rounded-2xl"/>;
  return (
    <div className="ow-soldout">
      <div className="ad-page-heading"><h1>Khuyến mãi</h1><Button className="ow-wide" onClick={() => setEditing({ promo: blank(), isNew: true })}><Plus/>Thêm khuyến mãi</Button></div>
      {promos.length ? (
        <>
          <ul className="ow-rows ad-promos">
            {promos.map((promo) => {
              const kind = kindOf(promo), Icon = kind ? KINDS[kind].Icon : CircleSlash, problem = promo.active && stuck(promo, menu);
              return (
                <li key={promo.id} className={promo.active && !problem ? undefined : 'off'}>
                  <RowButton onClick={() => setEditing({ promo, isNew: false })}>
                    <i aria-hidden><Icon/></i>
                    <span><b>{promo.name}</b><small>{rule(promo, menu)}</small>{conditions(promo) && <small>{conditions(promo)}</small>}{problem && <em>{problem}</em>}</span>
                  </RowButton>
                  <Switch aria-label={'Bật ' + promo.name} checked={promo.active} disabled={busy}
                    onCheckedChange={(active) => void send('PATCH', { id: promo.id, active }, (list) => list.map((x) => (x.id === promo.id ? { ...x, active } : x)), active ? 'Đã bật.' : 'Đã tắt.')}/>
                </li>
              );
            })}
          </ul>
          <p className="ow-tip">Mỗi đơn chỉ được một khuyến mãi: hệ thống lấy cái giảm nhiều nhất cho khách.</p>
        </>
      ) : <p className="ow-all-done">Chưa có khuyến mãi nào.</p>}
      {editing && (
        <Editor key={editing.promo.id} start={editing.promo} isNew={editing.isNew} menu={menu} busy={busy} close={() => { if (!busy) setEditing(null); }}
          save={(input) => {
            const row = { ...input, used: editing.promo.used };
            void send(editing.isNew ? 'POST' : 'PUT', input, (list) => (editing.isNew ? [row, ...list] : list.map((x) => (x.id === row.id ? row : x))), 'Đã lưu khuyến mãi.');
          }}
          remove={() => void send('DELETE', { id: editing.promo.id }, (list) => list.filter((x) => x.id !== editing.promo.id), 'Đã xóa khuyến mãi.')}/>
      )}
    </div>
  );
}
