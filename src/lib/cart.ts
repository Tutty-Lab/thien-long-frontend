// The guest's basket. One line is one dish with one set of choices: a small cola and a large one are two lines.
import {priceOptions, type Option, type OptionGroup} from '../domain/options';
import type {BasketLine} from '../domain/promotions';
import type {PublicMenuItem} from './menu';

/** Line key → how many. */
export type Cart = Record<string, number>;
export type CartLine = {
  key: string;
  item: PublicMenuItem;
  quantity: number;
  options: Option[];
  /** Price of one in euros, choices included. */
  unit: number;
  /** The same without the dish's special price. */
  regular: number;
  /** The part of `unit` the guest could have left out: an offer for a free dish does not cover it. */
  extra: number;
};
/** The most the API accepts per line. */
export const MAX_QUANTITY = 30;

export const lineKey = (id: string, options: string[] = []) => (options.length ? JSON.stringify([id, ...[...options].sort()]) : id);
export function parseLineKey(key: string): {id: string; options: string[]} {
  if (!key.startsWith('["')) return {id: key, options: []};
  try {
    const [id, ...options] = JSON.parse(key) as string[];
    return {id, options};
  } catch {
    return {id: key, options: []};
  }
}

const cents = (euros: number) => Math.round(euros * 100);
export const price = (item: PublicMenuItem) => item.sale ?? item.price;

/** The lines that can be ordered, in menu order, and the keys that cannot any more: dish or choice removed or sold out. */
export function cartLines(cart: Cart, menu: PublicMenuItem[]): {lines: CartLine[]; gone: string[]} {
  const position = new Map(menu.map((item, index) => [item.id, index]));
  const lines: CartLine[] = [];
  const gone: string[] = [];
  for (const [key, quantity] of Object.entries(cart)) {
    if (quantity <= 0) continue;
    const {id, options} = parseLineKey(key);
    const item = menu[position.get(id) ?? -1];
    const priced = item && !item.soldOut ? priceOptions(item.optionGroups, options) : null;
    if (!item || !priced || 'error' in priced) {
      gone.push(key);
      continue;
    }
    const plus = priced.surchargeCents;
    lines.push({key, item, quantity, options: priced.snapshot, unit: (cents(price(item)) + plus) / 100, regular: (cents(item.price) + plus) / 100, extra: priced.extraCents / 100});
  }
  lines.sort((a, b) => position.get(a.item.id)! - position.get(b.item.id)!);
  return {lines, gone};
}

/** The basket as promotions are worked out on. */
export const basketLines = (lines: CartLine[]): BasketLine[] => lines.map(({item, quantity, unit, extra}) =>
  ({id: item.id, category: item.category, quantity, unitCents: cents(unit), dishCents: cents(unit) - cents(extra)}));

const available = (group: OptionGroup) => group.options.filter(option => !option.soldOut);
/** False when there is nothing to decide, e.g. the only size of a drink. Such a dish goes straight into the basket. */
export const hasChoice = (groups: OptionGroup[]) => groups.some(group => available(group).length > group.minSelect);

/** What is selected before the guest chooses: whatever there is no way around, else the choice that costs nothing extra. */
export const presetOptions = (groups: OptionGroup[]) => groups.flatMap(group => {
  const options = available(group);
  if (options.length <= group.minSelect) return options.map(option => option.id);
  const free = group.minSelect === 1 && group.maxSelect === 1 && options.find(option => !option.price_cents);
  return free ? [free.id] : [];
});

/** The lowest price a dish can be ordered at, and whether a mandatory choice can make it dearer ("ab 3,50 €"). */
export function startingPrice(item: PublicMenuItem): {amount: number; varies: boolean} {
  let extra = 0;
  let varies = false;
  for (const group of item.optionGroups) {
    if (!group.minSelect) continue;
    const prices = available(group).map(option => option.price_cents).sort((a, b) => a - b);
    extra += prices.slice(0, group.minSelect).reduce((sum, value) => sum + value, 0);
    varies ||= prices[0] !== prices.at(-1);
  }
  return {amount: (cents(price(item)) + extra) / 100, varies};
}
