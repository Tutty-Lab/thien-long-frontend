// The shop a guest is ordering from, as the `restaurant` action describes it.
import {useCallback, useEffect, useRef, useState} from 'react';
import {speak} from '../i18n';
import {restaurant as brand} from '../landing-content';
import {isAccent, readableAccent} from './accent';
import type {DeliveryArea} from './delivery';
import {berlinDate, moment, type Lang} from './guest-time';
import {apiUrl, isFlagship} from './tenant';

export type ShopState = {
  slug: string;
  name: string;
  address: string;
  phone: string;
  logo: string;
  accent: string;
  language: Lang;
  preparation_minutes: number;
  acceptSchedule: [string, string][][] | null;
  holidays: {from: string; to: string; note: string}[];
  acceptingNow: boolean;
  closedReason: 'off' | 'paused' | 'holiday' | 'hours' | null;
  closedMessage: string;
  opensAt: string | null;
  orderAhead: number;
  phoneVerification: boolean;
  /** At least one coupon can be redeemed at the moment. */
  coupons: boolean;
  tableOrders: boolean;
  reservations: boolean;
  /** Where the shop's own drivers go at the moment. Empty: guests come and collect. */
  delivery: DeliveryArea[];
  /** It has areas, but nobody drives right now. */
  deliveryOff: boolean;
};

const unknown: ShopState = {
  slug: '', name: '', address: '', phone: '', logo: '', accent: '', language: 'de', preparation_minutes: 20, acceptSchedule: null, holidays: [],
  acceptingNow: true, closedReason: null, closedMessage: '', opensAt: null, orderAhead: 0, phoneVerification: false, coupons: false,
  // Until the shop has answered, a guest who scanned the code on a table is taken at their word.
  tableOrders: true, reservations: false, delivery: [], deliveryOff: false,
};
/** Thiên Long's website is built with its details, so they show before the API answers and fill in what the settings leave empty. */
const flagship: ShopState = {
  ...unknown, name: 'Thiên Long', address: 'Olgastraße 5, 89518 Heidenheim', phone: brand.phone, logo: '/restaurant/logo-thien-long-tile.svg',
};
const fallback = isFlagship ? flagship : unknown;
function complete(data: Partial<ShopState>): ShopState {
  const {name, address, phone, logo} = fallback;
  return {...fallback, ...data, name: data.name || name, address: data.address || address, phone: data.phone || phone, logo: data.logo || logo};
}
/** Another shop's page brings its data along (src/shop-head.ts), so it starts in its own name, colour and language. */
const delivered: Partial<ShopState> | null = typeof document === 'undefined' ? null : JSON.parse(document.getElementById('shop')?.textContent || 'null');
if (delivered) {
  paint(delivered.accent ?? '');
  void speak(delivered.language ?? 'de');
}

/** Loads the shop and keeps it current, so a page left open notices when ordering stops. */
export function useShop(demo = false) {
  const [shop, setShop] = useState(delivered ? complete(delivered) : fallback);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>(delivered ? 'ready' : 'loading');
  const refresh = useCallback(async () => {
    const response = await fetch(apiUrl('restaurant'));
    if (response.status === 404) setState('missing');
    if (!response.ok) return null;
    const next: ShopState = {...complete(await response.json()), ...(demo ? {acceptingNow: true, closedReason: null} : {})};
    await speak(next.language);
    setShop(next);
    setState('ready');
    return next;
  }, [demo]);
  useEffect(() => {
    const load = () => { if (!document.hidden) void refresh().catch(() => {}); };
    load();
    const timer = setInterval(load, 60_000);
    document.addEventListener('visibilitychange', load);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', load); };
  }, [refresh]);
  useEffect(() => paint(shop.accent), [shop.accent]);
  return {shop, state, refresh};
}

export type PickupDay = {date: string; times: string[]};
/** Times a guest can choose: to pick up or, with a postcode, for the driver to arrive. Null while they load; empty when the shop offers none. */
export function usePickupDays(orderAhead: number, zip = '') {
  const [days, setDays] = useState<PickupDay[] | null>(null);
  const wanted = useRef(zip);
  const refresh = useCallback(async () => {
    if (!orderAhead) return setDays([]);
    const response = await fetch(apiUrl('pickup-times' + (zip && '&zip=' + zip))).catch(() => null);
    const data = response?.ok ? await response.json() as {days?: PickupDay[]} : null;
    // The guest has typed another postcode meanwhile.
    if (wanted.current === zip) setDays(current => Array.isArray(data?.days) ? data.days : current ?? []);
  }, [orderAhead, zip]);
  useEffect(() => {
    wanted.current = zip;
    setDays(null);
    void refresh();
    const timer = setInterval(() => { if (!document.hidden) void refresh(); }, 300_000);
    return () => clearInterval(timer);
  }, [refresh, zip]);
  return {days, refresh};
}

const CLOSED: Record<Lang, {off: string; paused: string; holiday: string; hours: string; again: (when: string) => string; ahead: string}> = {
  de: {
    off: 'Wir nehmen derzeit keine Online-Bestellungen an.', paused: 'Online-Bestellungen sind kurz pausiert.', holiday: 'Heute haben wir geschlossen.',
    hours: 'Gerade geschlossen.', again: when => `Wieder ab ${when}.`, ahead: 'Du kannst schon für später bestellen.',
  },
  vi: {
    off: 'Nhà hàng đang tạm ngừng nhận đơn trực tuyến.', paused: 'Nhà hàng tạm ngưng nhận đơn một lát.', holiday: 'Hôm nay nhà hàng nghỉ.',
    hours: 'Nhà hàng đang đóng cửa.', again: when => `Nhận đơn lại: ${when}.`, ahead: 'Bạn có thể đặt trước cho giờ khác.',
  },
  en: {
    off: 'Online ordering is temporarily paused.', paused: 'Online ordering is paused for a moment.', holiday: 'We are closed today.',
    hours: 'We are closed right now.', again: when => `Back at ${when}.`, ahead: 'You can already order for later.',
  },
};
/** Why no order can be placed right now, when that changes, and whether ordering ahead is possible. */
export function closedText(shop: ShopState, lang: Lang, ahead: boolean, now = new Date()): string {
  const text = CLOSED[lang];
  const reason = shop.closedReason ?? 'off';
  const said = reason === 'paused' ? shop.closedMessage.trim() : '';
  return [
    // The owner types the message on a phone, mostly without a full stop.
    said ? said.replace(/[\p{L}\p{N})]$/u, '$&.') : text[reason],
    reason !== 'off' && shop.opensAt && text.again(moment(shop.opensAt, lang, now)),
    ahead && text.ahead,
  ].filter(Boolean).join(' ').replaceAll('..', '.');
}

export type Opening = {days: number[]; times: string[][]};
/** The week as the page lists it: neighbouring days with the same hours share a row. 0 = Sunday. */
export function openingsOf({acceptSchedule}: Pick<ShopState, 'acceptSchedule'>): Opening[] {
  if (isFlagship) return brand.openings;
  const rows: Opening[] = [];
  acceptSchedule?.forEach((times, fromMonday) => {
    if (!times.length) return;
    const day = (fromMonday + 1) % 7;
    const last = rows.at(-1);
    if (last && (last.days.at(-1)! + 1) % 7 === day && String(last.times) === String(times)) last.days.push(day);
    else rows.push({days: [day], times});
  });
  return rows;
}
export const closedOn = (shop: ShopState, at: Date) => {
  const date = berlinDate(at);
  return shop.holidays.some(h => date >= h.from && date <= h.to) || (isFlagship && brand.closedDates.includes(date));
};

export const phoneHref = (phone: string) => 'tel:' + (phone === brand.phone ? '+4973219251054' : phone.replace(/[^\d+]/g, ''));
export const routeHref = (address: string) => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(address);

/** Hands the shop's colour to menu-market.css, which stays terracotta without one. Set on <html> so popups get it too. */
function paint(accent: string) {
  const {style, dataset} = document.documentElement;
  if (!isAccent(accent)) { delete dataset.shopAccent; return; }
  dataset.shopAccent = '';
  style.setProperty('--shop-accent', readableAccent(accent));
}
