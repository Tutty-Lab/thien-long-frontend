import assert from 'node:assert/strict';
import test from 'node:test';
import {onRequest} from '../functions/_middleware';
import type {ShopState} from '../src/lib/shop';

const SHELL = '<!doctype html><html lang="de"><head><!--shop--></head><body><div id="root"></div></body></html>';
const hours: [string, string][] = [['11:00', '15:00'], ['17:00', '22:00']];
const pho: ShopState = {
  slug: 'pho-ha-noi', name: 'Phở "Hà Nội" & Söhne', address: 'Hauptstr. 12, 89518 Heidenheim', phone: '07321 555 010', logo: '', accent: '#b45309', language: 'vi',
  preparation_minutes: 20, acceptSchedule: [hours, [], hours, hours, hours, hours, hours], holidays: [], acceptingNow: true, closedReason: null, closedMessage: '</script><script>alert(1)</script>',
  opensAt: null, orderAhead: 0, phoneVerification: false, coupons: false, tableOrders: false, reservations: true,
};

/** Opens an address as the edge does. `asked` lists what it fetched itself; "next" means the finished files answer. */
async function open(address: string, {shop = pho, status = 200, method = 'GET', file = 200}: {shop?: ShopState; status?: number; method?: string; file?: number} = {}) {
  const asked: string[] = [];
  const response = await onRequest({
    request: new Request(address, {method}),
    env: {
      ASSETS: {fetch: async url => { asked.push(url.pathname); return new Response(url.pathname === '/shop-shell' ? SHELL : 'app'); }},
      ...(status && {API: {fetch: async url => { asked.push(url.host + url.search); return Response.json(status === 200 ? shop : {error: 'No'}, {status}); }}}),
    },
    next: async () => { asked.push('next'); return new Response(file === 404 ? 'Thien Long: Seite nicht gefunden' : 'file', {status: file}); },
  });
  return {asked, response, html: await response.text()};
}
const attribute = (html: string, pattern: RegExp) => pattern.exec(html)?.[1];

test("Thiên Long's pages are left alone, except for the ones without a file", async () => {
  for (const path of ['/', '/speisekarte/', '/blog/pho/', '/online-bestellen/?tisch=7', '/?tenant=thien-long', '/robots.txt', '/api/index?action=menu'])
    assert.deepEqual((await open('https://thien-long.de' + path)).asked, ['next'], path);
  assert.deepEqual((await open('https://www.thien-long.de./')).asked, ['next']);
  for (const path of ['/admin', '/admin/', '/admin/preview', '/bep', '/checkout/', '/konto/', '/superadmin'])
    assert.deepEqual((await open('https://preview.thien-long.pages.dev' + path)).asked, ['/app'], path);
  assert.deepEqual((await open('https://pho.example/', {method: 'POST'})).asked, ['next']);
  assert.deepEqual((await open('https://pho.example/api/index?action=menu')).asked, ['next']);
  assert.deepEqual((await open('https://pho.example/assets/index-1.js')).asked, ['next']);
  assert.deepEqual((await open('https://pho.example/superadmin')).asked, ['/app'], 'the operator works for no shop in particular');
});

test("a shop's own domain shows its name, facts and data, and can be found", async () => {
  const {asked, response, html} = await open('https://pho.example/');
  assert.deepEqual(asked.sort(), ['/shop-shell', 'pho.example?action=restaurant']);
  assert.equal(response.status, 200);
  assert.match(html, /<html lang="vi">/);
  assert.match(html, /<title>Phở &quot;Hà Nội&quot; &amp; Söhne ở Heidenheim · Đặt món online<\/title>/);
  assert.equal(attribute(html, /rel="canonical" href="([^"]+)"/), 'https://pho.example/');
  assert.doesNotMatch(html, /noindex|Thien Long/);
  assert.equal((await open('https://pho.example/online-bestellen/')).html.match(/rel="canonical" href="([^"]+)"/)?.[1], 'https://pho.example/', 'one page, one address');
  const data = JSON.parse(attribute(html, /<script type="application\/ld\+json">([^<]*)<\/script>/)!);
  assert.deepEqual(data.address, {'@type': 'PostalAddress', streetAddress: 'Hauptstr. 12', postalCode: '89518', addressLocality: 'Heidenheim', addressCountry: 'DE'});
  assert.deepEqual(data.openingHours.slice(0, 3), ['Mo 11:00-15:00', 'Mo 17:00-22:00', 'We 11:00-15:00']);
  // Whatever a shop types stays text.
  assert.deepEqual(JSON.parse(attribute(html, /<script id="shop" type="application\/json">([^<]*)<\/script>/)!), pho);
  assert.equal(html.match(/<script/g)?.length, 2);
  assert.match(decodeURIComponent(attribute(html, /rel="icon" href="([^"]+)"/)!), /fill="#b45309"[\s\S]*>P<\/text>/);
});

test('small pages, the owner’s side and unknown addresses', async () => {
  const contact = await open('https://pho.example/kontakt/');
  assert.match(contact.html, /<title>Liên hệ · Phở/);
  assert.equal(attribute(contact.html, /rel="canonical" href="([^"]+)"/), 'https://pho.example/kontakt/');
  const admin = await open('https://pho.example/admin');
  assert.equal(admin.response.status, 200);
  assert.match(admin.html, /<title>Phở &quot;Hà Nội&quot; &amp; Söhne<\/title>[\s\S]*noindex/);
  const lost = await open('https://pho.example/speisekarte/');
  assert.equal(lost.response.status, 404);
  assert.match(lost.html, /noindex/);
  const missing = await open('https://pho.example/karte.pdf', {file: 404});
  assert.equal(missing.response.status, 404);
  assert.match(missing.html, /<title>Phở/);
  assert.doesNotMatch(missing.html, /Thien Long/);
  assert.match((await open('https://pho.example/robots.txt')).html, /Allow: \/api\/index\?action=menu\n[\s\S]*Sitemap: https:\/\/pho\.example\/sitemap\.xml/);
  assert.match((await open('https://pho.example/sitemap.xml')).html, /<loc>https:\/\/pho\.example\/kontakt\/<\/loc>/);
});

test('on a shared host the shop is named in the address and stays out of search results', async () => {
  const {asked, html} = await open('https://thien-long.pages.dev/?tenant=pho-ha-noi&tisch=7', {shop: {...pho, logo: '/api/index?action=media&id=1&x="'}});
  assert.ok(asked.includes('thien-long.pages.dev?action=restaurant&tenant=pho-ha-noi'));
  assert.match(html, /noindex/);
  assert.doesNotMatch(html, /canonical|ld\+json/);
  assert.equal(attribute(html, /property="og:image" content="([^"]+)"/), 'https://thien-long.pages.dev/api/index?action=media&amp;id=1&amp;x=%22');
  assert.match((await open('https://sushi.example/', {shop: {...pho, slug: 'thien-long'}})).html, /noindex/, 'one more address of Thiên Long');
});

test('no such shop, and an API that is away', async () => {
  const missing = await open('https://thien-long.pages.dev/?tenant=nobody', {status: 404});
  assert.equal(missing.response.status, 404);
  assert.match(missing.html, /<title>Online bestellen<\/title>[\s\S]*<div id="root">/);
  const typo = await open('https://thien-long.pages.dev/?tenant=ph%C3%B6', {status: 404});
  assert.equal(typo.response.status, 404, 'a mistyped shop is never Thiên Long');
  assert.ok(typo.asked.includes('thien-long.pages.dev?action=restaurant&tenant=-'));
  assert.deepEqual((await open('https://thien-long.pages.dev/?tenant=')).asked, ['next'], 'no shop named');
  assert.equal((await open('https://pho.example/', {status: 500})).response.status, 503);
  assert.equal((await open('https://pho.example/', {status: 0})).response.status, 503, 'no API bound');
});
