import assert from 'node:assert/strict';
import test from 'node:test';
import type {OptionGroup} from '../src/domain/options';
import type {PublicMenuItem} from '../src/lib/menu';
import type {ShopState} from '../src/lib/shop';

// lib/tenant.ts reads the address once, so the page has to be there before anything is imported.
Object.assign(globalThis, {location: new URL('https://shops.example/online-bestellen/?tenant=pho-viet')});
const {inMenuOrder} = await import('../src/data/menu-groups');
const {cartLines, hasChoice, lineKey, parseLineKey, presetOptions, startingPrice} = await import('../src/lib/cart');
const {clockTime, dayLabel, moment} = await import('../src/lib/guest-time');
const {readableAccent} = await import('../src/lib/accent');
const {closedOn, closedText, openingsOf, phoneHref} = await import('../src/lib/shop');
const {apiUrl, isFlagship, tenantKey, withTenant} = await import('../src/lib/tenant');

const option = (id: string, price_cents = 0, soldOut = false) => ({id, name: id, price_cents, soldOut});
const group = (id: string, minSelect: number, maxSelect: number, options: ReturnType<typeof option>[]): OptionGroup => ({id, name: id, minSelect, maxSelect, options});
const dish = (id: string, extra: Partial<PublicMenuItem> = {}): PublicMenuItem =>
  ({id, name: id, category: 'Suppen', description: '', image: '', price: 10, sale: null, spice: 0, optionGroups: [], i18n: null, allergens: null, marks: [], ...extra});
const size = group('size', 1, 1, [option('small'), option('large', 150)]);
const extras = group('extras', 0, 2, [option('egg', 100), option('chili'), option('beef', 250, true)]);

test('a dish with other choices is another line, whatever order they were ticked in', () => {
  assert.equal(lineKey('pho'), 'pho');
  assert.equal(lineKey('pho', ['b', 'a']), lineKey('pho', ['a', 'b']));
  assert.deepEqual(parseLineKey(lineKey('pho', ['b', 'a'])), {id: 'pho', options: ['a', 'b']});
  assert.deepEqual(parseLineKey('["broken'), {id: '["broken', options: []});
});

test('basket lines follow the menu, cost what the API charges, and name what is gone', () => {
  const menu = [dish('roll', {sale: 8.5}), dish('pho', {optionGroups: [size, extras]}), dish('duck', {soldOut: true})];
  const pho = lineKey('pho', ['large', 'egg']);
  const {lines, gone} = cartLines({[pho]: 2, roll: 1, duck: 1, unknown: 3, pho: 1, [lineKey('pho', ['small', 'beef'])]: 1, nothing: 0}, menu);
  assert.deepEqual(lines.map(({key, quantity, unit, regular}) => ({key, quantity, unit, regular})), [
    {key: 'roll', quantity: 1, unit: 8.5, regular: 10},
    {key: pho, quantity: 2, unit: 12.5, regular: 12.5},
  ]);
  // Sold out, removed, without its mandatory size, with a sold-out extra.
  assert.deepEqual(gone, ['duck', 'unknown', 'pho', lineKey('pho', ['small', 'beef'])]);
});

test('the sheet opens only for a real choice and starts on the one that costs nothing', () => {
  assert.equal(hasChoice([]), false);
  assert.equal(hasChoice([group('size', 1, 1, [option('only'), option('gone', 0, true)])]), false);
  assert.equal(hasChoice([size]), true);
  assert.equal(hasChoice([extras]), true);
  assert.deepEqual(presetOptions([size, extras]), ['small']);
  assert.deepEqual(presetOptions([group('size', 1, 1, [option('a', 100), option('b', 200)])]), []);
  assert.deepEqual(presetOptions([group('size', 1, 1, [option('a', 100), option('b', 200, true)])]), ['a']);
  assert.deepEqual(startingPrice(dish('pho', {optionGroups: [size, extras]})), {amount: 10, varies: true});
  assert.deepEqual(startingPrice(dish('pho', {sale: 9, optionGroups: [group('size', 1, 1, [option('a', 50), option('b', 50)])]})), {amount: 9.5, varies: false});
});

test('times are German wherever the phone is, also across the change to summer time', () => {
  const now = new Date('2026-12-24T10:00:00Z');
  assert.equal(clockTime('2026-12-24T17:30:00Z', 'de'), '18:30 Uhr');
  assert.equal(clockTime('2026-07-01T16:30:00Z', 'vi'), '18:30');
  assert.equal(moment('2026-12-24T17:30:00Z', 'en', now), '18:30');
  assert.equal(moment('2026-12-25T10:00:00Z', 'de', now), 'Morgen, 11:00 Uhr');
  // 23:30 in London is already the next day in Heidenheim.
  assert.equal(moment('2026-12-25T23:30:00Z', 'vi', now), dayLabel('2026-12-26', 'vi', now) + ', 00:30');
  assert.equal(moment('2026-12-25T23:00:00Z', 'de', now), dayLabel('2026-12-26', 'de', now), 'midnight stands for the day alone');
  assert.equal(dayLabel('2027-03-28', 'en', new Date('2027-03-27T12:00:00Z')), 'Tomorrow');
  assert.equal(dayLabel('2027-03-29', 'en', new Date('2027-03-28T12:00:00Z')), 'Tomorrow');
});

const shop: ShopState = {
  slug: 'pho-viet', name: 'Phố Việt', address: '', phone: '', logo: '', accent: '', preparation_minutes: 20, acceptSchedule: null, holidays: [],
  acceptingNow: false, closedReason: 'off', closedMessage: '', opensAt: null, orderAhead: 0, phoneVerification: false, coupons: false, reservations: false,
};
test('a closed shop says why, until when, and whether ordering ahead works', () => {
  const now = new Date('2026-12-24T10:00:00Z'), opensAt = '2026-12-24T16:00:00Z';
  assert.equal(closedText(shop, 'de', false, now), 'Wir nehmen derzeit keine Online-Bestellungen an.');
  assert.equal(closedText({...shop, closedReason: 'hours', opensAt}, 'de', false, now), 'Gerade geschlossen. Wieder ab 17:00 Uhr.');
  assert.equal(closedText({...shop, closedReason: 'hours', opensAt}, 'vi', true, now), 'Nhà hàng đang đóng cửa. Nhận đơn lại: 17:00. Bạn có thể đặt trước cho giờ khác.');
  assert.equal(closedText({...shop, closedReason: 'paused', closedMessage: 'Küche voll.', opensAt}, 'de', false, now), 'Küche voll. Wieder ab 17:00 Uhr.');
  // Without a schedule the shop only knows the day it is back.
  assert.equal(closedText({...shop, closedReason: 'holiday', opensAt: '2026-12-25T23:00:00Z'}, 'de', false, now), 'Heute haben wir geschlossen. Wieder ab Sa., 26. Dez.');
});

test('opening hours group neighbouring days, holidays close them', () => {
  const lunch: [string, string][] = [['11:00', '15:00']], evening: [string, string][] = [['17:00', '22:00']];
  assert.deepEqual(openingsOf({acceptSchedule: [lunch, lunch, [], lunch, evening, evening, evening]}), [
    {days: [1, 2], times: lunch}, {days: [4], times: lunch}, {days: [5, 6, 0], times: evening},
  ]);
  assert.deepEqual(openingsOf({acceptSchedule: null}), []);
  const away = {...shop, holidays: [{from: '2026-12-24', to: '2026-12-25', note: ''}]};
  assert.equal(closedOn(away, new Date('2026-12-25T22:59:00Z')), true);
  assert.equal(closedOn(away, new Date('2026-12-25T23:01:00Z')), false);
});

test('white text stays readable on whatever colour an owner picks', () => {
  assert.equal(readableAccent('#a3431f'), '#a3431f');
  for (const hex of ['#ffffff', '#ffd700', '#7fffd4', '#c0532e', '#ff0000', '#000000']) {
    const [r, g, b] = [1, 3, 5].map(at => parseInt(readableAccent(hex).slice(at, at + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    assert.ok(1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 4.5, hex);
  }
});

test('links, calls and stored data stay with the shop in the address', () => {
  assert.equal(isFlagship, false);
  assert.equal(apiUrl('order&id=1'), '/api/index?action=order&id=1&tenant=pho-viet');
  assert.equal(withTenant('/checkout'), '/checkout?tenant=pho-viet');
  assert.equal(withTenant('/online-bestellen/?tisch=4#menu'), '/online-bestellen/?tisch=4&tenant=pho-viet#menu');
  for (const elsewhere of ['https://pho.example/', '//pho.example/', 'mailto:pho@host.example', '#top', '']) assert.equal(withTenant(elsewhere), elsewhere);
  assert.equal(tenantKey('pickup-cart'), 'pickup-cart:pho-viet');
  assert.equal(phoneHref('07321 / 00 00-00'), 'tel:07321000000');
});

test('categories stand as the shop arranged them, those of one group next to each other', () => {
  assert.deepEqual(inMenuOrder(['Phở', 'Desserts', 'Bún', 'Phở', 'Sushi Bowl', 'Tee', 'Sashimi', 'Biere']),
    ['Phở', 'Desserts', 'Bún', 'Sushi Bowl', 'Sashimi', 'Tee', 'Biere']);
  assert.deepEqual(inMenuOrder([]), []);
});

test('an order gets its key without https as well', async () => {
  const {uuid} = await import('../src/lib/uuid');
  const real = crypto.randomUUID;
  try {
    Object.defineProperty(crypto, 'randomUUID', {value: undefined, configurable: true, writable: true});
    const keys = Array.from({length: 50}, uuid);
    for (const key of keys) assert.match(key, /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
    assert.equal(new Set(keys).size, 50);
  } finally {
    Object.defineProperty(crypto, 'randomUUID', {value: real, configurable: true, writable: true});
  }
});
