import {test} from 'node:test';
import assert from 'node:assert/strict';
import {basketLines, cartLines, lineKey} from '../src/lib/cart';
import {isRunning, pickAutoPromotion, subtotalOf, worthOf, type Promotion} from '../src/domain/promotions';
import {dishOffer, forEveryone} from '../src/Offers';
import type {PublicMenuItem} from '../src/lib/menu';

const promo: Promotion = {id: 'p', name: 'Rabatt', description: '', type: 'item_percent', percent: 20, amount_cents: 0, min_order_cents: 0, dishes: [], categories: ['Suppen'],
  orderMode: 'any', customer: 'any', oncePerCustomer: false, display: 'always', days: [], fromTime: '10:00', toTime: '15:00', startsOn: null, endsOn: null, coupon: ''};
const group = (id: string, minSelect: number, price_cents: number) => ({id, name: id, minSelect, maxSelect: 1, options: [{id: id + '1', name: id, price_cents}]});
const pho = {id: 'pho', name: 'Phở', category: 'Suppen', price: 11.5, sale: null, optionGroups: [group('size', 1, 150), group('egg', 0, 100)]} as unknown as PublicMenuItem;
const tea = {id: 'tea', name: 'Tee', category: 'Getränke', price: 3.9, sale: null, optionGroups: []} as unknown as PublicMenuItem;
const at = {day: 0, date: '2026-12-28', time: '12:00', orderMode: 'pickup' as const};
const basket = (cart: Record<string, number>) => ({...at, lines: basketLines(cartLines(cart, [pho, tea]).lines)});

test('an extra the guest could have left out is never free, the size of a dish is', () => {
  const {lines} = basket({[lineKey('pho', ['size1', 'egg1'])]: 2, tea: 1});
  assert.deepEqual(lines, [
    {id: 'pho', category: 'Suppen', quantity: 2, unitCents: 1400, dishCents: 1300},
    {id: 'tea', category: 'Getränke', quantity: 1, unitCents: 390, dishCents: 390},
  ]);
  assert.equal(subtotalOf(lines), 3190);
  assert.deepEqual(worthOf({...promo, type: 'bogo', percent: 100}, {...at, lines}), {lacks: null, cents: 1300});
  assert.deepEqual(worthOf(promo, {...at, lines}), {lacks: null, cents: 560});
});

test('the page only takes off what holds for every guest, and one offer at a time', () => {
  const offers = [promo, {...promo, id: 'new', percent: 90, customer: 'new' as const}, {...promo, id: 'once', percent: 80, oncePerCustomer: true}, {...promo, id: 'table', percent: 70, orderMode: 'delivery' as const}];
  const now = basket({[lineKey('pho', ['size1'])]: 1, tea: 1});
  const mine = offers.filter(x => isRunning(x, now)).filter(forEveryone);
  assert.deepEqual(mine.map(x => x.id), ['p']);
  assert.equal(pickAutoPromotion([...mine, {...promo, id: 'cart', type: 'cart_amount', amount_cents: 300}], now)?.promo.id, 'cart');
});

test('a dish names the offers it belongs to', () => {
  const pair = {...promo, type: 'bogo' as const, percent: 50}, gift = {...promo, type: 'free_item' as const, categories: [], dishes: ['tea'], min_order_cents: 3050};
  assert.equal(dishOffer([promo, pair, gift], pho, 'de'), '−20 % · Zweites −50 %');
  assert.equal(dishOffer([promo, {...pair, percent: 100}], pho, 'vi'), '−20% · Mua 1 tặng 1');
  assert.equal(dishOffer([promo, gift], tea, 'en').replaceAll('\u00a0', ' '), 'Free from 30,50 €');
  assert.equal(dishOffer([{...promo, type: 'cart_percent', categories: []}], pho, 'de'), '');
});
