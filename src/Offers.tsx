// Promotions as a guest meets them: listed above the menu, as a tag on a dish, and in the basket as what is still missing.
import {Gift, Plus, Tag} from 'lucide-react';
import {berlinParts, covers, worthOf, type Basket, type Promotion} from './domain/promotions';
import {hasChoice} from './lib/cart';
import {money} from './lib/dish';
import {dayLabel, type Lang} from './lib/guest-time';
import type {PublicMenuItem} from './lib/menu';

const TEXT: Record<Lang, {
  offers: string; on: (things: string) => string; some: string; pair: string; second: (off: string) => string; free: string;
  from: (amount: string) => string; until: (day: string) => string; today: string; new: string; returning: string; once: string;
  gift: string; another: string; anotherOff: (off: string) => string; more: (amount: string, name: string) => string;
}> = {
  de: {
    offers: 'Angebote', on: things => `auf ${things}`, some: 'ausgewählte Artikel', pair: '2 für 1', second: off => `Zweites ${off}`, free: 'Gratis',
    from: amount => `ab ${amount}`, until: day => `bis ${day}`, today: 'nur noch heute', new: 'für neue Gäste', returning: 'für Stammgäste', once: 'einmal pro Gast',
    gift: 'Gratis dazu:', another: 'Leg noch eins dazu: Das günstigere ist gratis.', anotherOff: off => `Leg noch eins dazu: ${off} auf das günstigere.`,
    more: (amount, name) => `Noch ${amount} bis „${name}“.`,
  },
  vi: {
    offers: 'Ưu đãi', on: things => `cho ${things}`, some: 'một số món', pair: 'Mua 1 tặng 1', second: off => `Món thứ hai ${off}`, free: 'Tặng',
    from: amount => `đơn từ ${amount}`, until: day => `đến ${day}`, today: 'chỉ hôm nay', new: 'cho khách mới', returning: 'cho khách quen', once: 'mỗi khách một lần',
    gift: 'Tặng bạn:', another: 'Thêm một món nữa: món rẻ hơn được tặng.', anotherOff: off => `Thêm một món nữa: món rẻ hơn ${off}.`,
    more: (amount, name) => `Thêm ${amount} nữa để được “${name}”.`,
  },
  en: {
    offers: 'Offers', on: things => `on ${things}`, some: 'selected items', pair: '2 for 1', second: off => `Second one ${off}`, free: 'Free',
    from: amount => `from ${amount}`, until: day => `until ${day}`, today: 'today only', new: 'for new guests', returning: 'for returning guests', once: 'once per guest',
    gift: 'Free with your order:', another: 'Add one more: the cheaper one is free.', anotherOff: off => `Add one more: ${off} on the cheaper one.`,
    more: (amount, name) => `${amount} more for “${name}”.`,
  },
};
const euros = (cents: number) => cents % 100 ? money(cents / 100) : cents / 100 + '\u00a0€';
const off = (promo: Promotion, lang: Lang) => promo.type === 'cart_amount' ? '−' + euros(promo.amount_cents) : `−${promo.percent}${lang === 'de' ? ' ' : ''}%`;
const pair = (promo: Promotion, lang: Lang) => promo.percent < 100 ? TEXT[lang].second(off(promo, lang)) : TEXT[lang].pair;

/** Counts for every guest. Whether somebody is new here shows only when the order comes in with their number. */
export const forEveryone = (promo: Promotion) => promo.customer === 'any' && !promo.oncePerCustomer;

/** The few words next to the price of a dish that belongs to an offer. */
export const dishOffer = (promos: Promotion[], item: PublicMenuItem, lang: Lang) => promos.filter(promo => covers(promo, item)).map(promo =>
  promo.type === 'bogo' ? pair(promo, lang) : promo.type === 'free_item' ? `${TEXT[lang].free} ${TEXT[lang].from(euros(promo.min_order_cents))}` : off(promo, lang)).join(' · ');

/** The offers of the moment. `names` gives the dishes and categories one is about, as far as they are on the menu. */
export function Offers({promos, names, lang}: {promos: Promotion[]; names: (promo: Promotion) => string[]; lang: Lang}) {
  const T = TEXT[lang];
  const shown = promos.flatMap(promo => {
    const about = names(promo);
    if (!promo.type.startsWith('cart_') && !about.length) return [];
    const things = about.length > 2 ? T.some : about.join(', ');
    const facts = [
      promo.type === 'bogo' ? (promo.name === pair(promo, lang) ? things : `${pair(promo, lang)}: ${things}`) : promo.type === 'free_item' ? `${T.free}: ${things}` : off(promo, lang) + (things && ' ' + T.on(things)),
      promo.min_order_cents > 0 && T.from(euros(promo.min_order_cents)),
      promo.display === 'limited' && `${promo.fromTime}–${promo.toTime}`,
      promo.endsOn && (promo.endsOn === berlinParts().date ? T.today : T.until(dayLabel(promo.endsOn, lang))),
      promo.customer !== 'any' && T[promo.customer],
      promo.oncePerCustomer && T.once,
    ];
    return [{promo, text: facts.filter(Boolean).join(' · ')}];
  });
  if (!shown.length) return null;
  return <ul className="om-offers" aria-label={T.offers}>{shown.map(({promo, text}) => {
    const Icon = promo.type === 'free_item' ? Gift : Tag;
    return <li key={promo.id}><Icon aria-hidden/><span><b>{promo.name}</b><small>{text}</small></span></li>;
  })}</ul>;
}

/** Further away than this, a hint would only be in the way. */
const NEAR = 1000;
/** What turns a basket without a discount into one with an offer, the free dish first. */
export function OfferHint({promos, basket, menu, name, lang, add}: {
  promos: Promotion[]; basket: Basket; menu: PublicMenuItem[]; name: (item: PublicMenuItem) => string; lang: Lang; add: (item: PublicMenuItem) => void;
}) {
  const T = TEXT[lang];
  const lacking = promos.map(promo => ({promo, ...worthOf(promo, basket)}));
  const started = (promo: Promotion) => basket.lines.some(line => covers(promo, line));
  const gift = lacking.find(({promo, lacks}) => promo.type === 'free_item' && lacks === 'dish')?.promo;
  const dishes = gift ? menu.filter(item => !item.soldOut && covers(gift, item)) : [];
  if (dishes.length) return <div className="om-hint">
    <p><Gift aria-hidden/>{T.gift}</p>
    {dishes.map(item => <button type="button" key={item.id} aria-haspopup={hasChoice(item.optionGroups) ? 'dialog' : undefined} onClick={() => add(item)}><Plus aria-hidden/>{name(item)}</button>)}
  </div>;
  const half = lacking.find(({promo, lacks}) => promo.type === 'bogo' && lacks === 'dish' && started(promo))?.promo;
  if (half) return <div className="om-hint"><p><Tag aria-hidden/>{half.percent < 100 ? T.anotherOff(off(half, lang)) : T.another}</p></div>;
  const near = lacking.filter(({promo, lacks, cents}) => lacks === 'value' && cents! <= NEAR && (promo.type.startsWith('cart_') || promo.type === 'free_item' || started(promo)))
    .sort((a, b) => a.cents! - b.cents!)[0];
  return near ? <div className="om-hint"><p><Tag aria-hidden/>{T.more(euros(near.cents!), near.promo.name)}</p></div> : null;
}
