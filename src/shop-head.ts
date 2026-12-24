// The <head> of another shop's page. Google and link previews run no JavaScript, so functions/_middleware.ts writes it
// into dist/shop-shell.html before the page leaves the edge: no React and nothing of the browser in here.
// Thiên Long's pages have theirs from scripts/prerender.mjs.
import {isAccent, readableAccent} from './lib/accent';
import type {Lang} from './lib/guest-time';
import type {ShopState} from './lib/shop';

const WORDS: Record<Lang, {in: string; order: string; contact: string; reserve: string; pickup: string}> = {
  de: {in: 'in', order: 'Online bestellen', contact: 'Kontakt', reserve: 'Tisch reservieren', pickup: 'Speisekarte ansehen, online bestellen und abholen'},
  vi: {in: 'ở', order: 'Đặt món online', contact: 'Liên hệ', reserve: 'Đặt bàn', pickup: 'Xem thực đơn, đặt món online rồi đến lấy'},
  en: {in: 'in', order: 'Order online', contact: 'Contact', reserve: 'Reserve a table', pickup: 'See the menu, order online and pick up'},
};
const PAGES = {
  '/': 'order', '/menu': 'order', '/online-bestellen': 'order', '/kontakt': 'contact', '/tisch-reservieren': 'reserve',
  '/impressum': 'Impressum', '/datenschutz': 'Datenschutz',
} as const;
/** What guests and Google can open; the path has no slash at its end. Undefined for everything else. */
export const publicPage = (path: string) => (Object.hasOwn(PAGES, path) ? PAGES[path as keyof typeof PAGES] : undefined);

/** "Hauptstr. 12, 89518 Heidenheim" in its parts. Null when it is written in another way. */
function postal(address: string) {
  const [, street, code, city] = /^(.+?),?\s+(\d{5})\s+(.+)$/.exec(address) ?? [];
  return city ? {street, code, city} : null;
}
export function orderTitle({name, address}: Pick<ShopState, 'name' | 'address'>, lang: Lang) {
  const city = postal(address)?.city;
  return [name && city ? `${name} ${WORDS[lang].in} ${city}` : name, WORDS[lang].order].filter(Boolean).join(' · ');
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const json = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

/** A shop without a logo gets the first letter of its name in its colour. */
function letter({name, accent}: ShopState) {
  const fill = isAccent(accent) ? readableAccent(accent) : '#c0532e';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="${fill}"/>`
    + `<text x="32" y="45" font-family="system-ui,sans-serif" font-size="38" font-weight="700" text-anchor="middle" fill="#fff">${escape([...name.trim()][0]?.toUpperCase() ?? '')}</text></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

const WEEK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
/** What Google shows beside its results (schema.org). */
function facts(shop: ShopState, home: string) {
  const at = postal(shop.address);
  return {
    '@context': 'https://schema.org', '@type': 'Restaurant', '@id': home + '#restaurant', name: shop.name, url: home, hasMenu: home,
    address: at ? {'@type': 'PostalAddress', streetAddress: at.street, postalCode: at.code, addressLocality: at.city, addressCountry: 'DE'} : shop.address,
    ...(shop.phone && {telephone: shop.phone}),
    ...(shop.logo && {logo: new URL(shop.logo, home).href, image: new URL(shop.logo, home).href}),
    ...(shop.acceptSchedule && {openingHours: shop.acceptSchedule.flatMap((times, day) => times.map(([from, to]) => `${WEEK[day]} ${from}-${to}`))}),
    acceptsReservations: shop.reservations,
  };
}

/** `indexed` is false for addresses Google should not list: another shop's host, the basket, the owner's side. */
export function shopHead(shop: ShopState, path: string, {origin, indexed}: {origin: string; indexed: boolean}) {
  const words = WORDS[shop.language], page = publicPage(path), home = origin + '/';
  const title = page === 'order' ? orderTitle(shop, shop.language)
    : [page && (page in words ? words[page as 'contact' | 'reserve'] : page), shop.name].filter(Boolean).join(' · ');
  const description = `${words.pickup}: ${[shop.name, shop.address].filter(Boolean).join(', ')}.`;
  const image = shop.logo && new URL(shop.logo, home).href;
  const url = page === 'order' ? home : origin + path + '/';
  const og = {type: 'website', site_name: shop.name, title, description, ...(image && {image}), ...(indexed && {url})};
  return [
    `<title>${escape(title)}</title>`,
    `<link rel="icon" href="${escape(shop.logo || letter(shop))}"/>`,
    shop.logo && `<link rel="apple-touch-icon" href="${escape(shop.logo)}"/>`,
    `<meta name="robots" content="${indexed ? 'max-image-preview:large' : 'noindex'}"/>`,
    page && `<meta name="description" content="${escape(description)}"/>`,
    indexed && `<link rel="canonical" href="${escape(url)}"/>`,
    ...(page ? Object.entries(og).map(([name, content]) => `<meta property="og:${name}" content="${escape(content)}"/>`) : []),
    indexed && `<script type="application/ld+json">${json(facts(shop, home))}</script>`,
    // src/lib/shop.ts starts from it, so the first thing a guest sees is this shop and not an empty page.
    `<script id="shop" type="application/json">${json(shop)}</script>`,
  ].filter(Boolean).join('');
}

export const shopRobots = (origin: string) =>
  // Google has to read the menu to see the page as a guest does.
  `User-agent: *\n${['menu', 'restaurant', 'media', 'page'].map(action => `Allow: /api/index?action=${action}\n`).join('')}`
  + ['/admin', '/superadmin', '/bep', '/checkout', '/konto', '/api/'].map(path => `Disallow: ${path}\n`).join('')
  + `\nSitemap: ${origin}/sitemap.xml\n`;
export const shopSitemap = (origin: string) =>
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + ['/', '/kontakt/', '/tisch-reservieren/', '/impressum/', '/datenschutz/'].map(path => `  <url><loc>${escape(origin + path)}</loc></url>\n`).join('') + '</urlset>\n';
