// Every shop runs on this one build, but the finished HTML files, the icon and the manifest in it are Thiên Long's.
// For any other shop this answers with the empty app shell and puts that shop's name, colour and logo into it.
// Thiên Long's own addresses pass straight through, without asking the API anything.

const FLAGSHIP = 'thien-long';
// The same two rules as in src/lib/tenant.ts: the page and its <head> have to agree on the shop.
const SHARED_HOSTS = /(^|\.)(thien-long\.de|thienlongparadies\.de|pages\.dev|workers\.dev|localhost)$|^[\d.]+$|^\[/;
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

// Every page another shop has, with the title the page sets once it runs. {} is the shop's name.
const TITLES = {
  '/': '{} · Bestellen', '/online-bestellen': '{} · Bestellen', '/menu': '{} · Bestellen', '/checkout': '{} · Bestellen',
  '/tisch-reservieren': 'Tisch reservieren · {}', '/kontakt': 'Kontakt · {}', '/impressum': 'Impressum · {}', '/datenschutz': 'Datenschutz · {}',
  '/konto': 'Bestellungen · {}', '/admin': '{}', '/bep': 'Bếp · {}', '/superadmin': 'Superadmin',
};
const SEARCHABLE = ['/', '/online-bestellen', '/tisch-reservieren', '/kontakt', '/impressum', '/datenschutz'];
/** The pages public/_redirects sends to the app. */
const APP = /^\/(admin|bep|superadmin|checkout)(\/|$)/;

const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const file = (body, type) => new Response(body, {headers: {'Content-Type': type, 'Cache-Control': 'public, max-age=300'}});
const uncached = status => ({'Cache-Control': 'no-store', ...(status === 503 && {'Retry-After': '30'})});
const nothing = status => new Response(null, {status, headers: uncached(status)});

const FRESH = 60_000;
const lookups = new Map();

/** Null for Thiên Long. Otherwise a status, and the shop with status 200: 404 is an unknown shop, 503 an API that does not answer. */
async function findShop(request, env, url, tenant) {
  const key = tenant ? '?' + tenant : url.host;
  const last = lookups.get(key);
  if (last && Date.now() - last.at < FRESH) return last.found;
  const address = new URL('/api/index?action=restaurant', url);
  if (tenant) address.searchParams.set('tenant', tenant);
  try {
    // The API finds the shop by the host and counts its limits per visitor address.
    const response = await env.API.fetch(address.href, {
      headers: {Host: url.host, 'CF-Connecting-IP': request.headers.get('CF-Connecting-IP') ?? 'unknown'}, signal: AbortSignal.timeout(2000),
    });
    if (!response.ok && response.status !== 404) throw new Error('HTTP ' + response.status);
    const found = response.ok ? readShop(await response.json()) : {status: 404};
    if (lookups.size > 500) lookups.clear();
    lookups.set(key, {at: Date.now(), found});
    return found;
  } catch {
    return last ? last.found : {status: 503};
  }
}

function readShop({slug, name, address, phone, logo, accent, reservations}) {
  // An API without tenants names no slug: it only knows Thiên Long.
  if (!slug || slug === FLAGSHIP) return null;
  return {status: 200, shop: {name: name?.trim() || slug, address, phone, logo, accent: /^#[\da-f]{6}$/i.test(accent) ? accent : '', reservations}};
}

/** Owners type this address themselves, so only https and this site's own files count. */
function logoOf({logo}, url) {
  if (!logo || !URL.canParse(logo, url)) return '';
  const address = new URL(logo, url);
  return address.origin === url.origin ? address.pathname + address.search : address.protocol === 'https:' ? address.href : '';
}

/** For a shop without a logo: its initial on its colour. */
function initial({name, accent}) {
  const colour = accent || '#c0532e';
  const [red, green, blue] = [1, 3, 5].map(at => parseInt(colour.slice(at, at + 2), 16));
  const ink = red * 0.299 + green * 0.587 + blue * 0.114 > 160 ? '#1c1917' : '#ffffff';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="${colour}"/><text x="32" y="33" fill="${ink}" font-family="system-ui,sans-serif" font-size="38" font-weight="700" text-anchor="middle" dominant-baseline="central">${escape([...name][0].toUpperCase())}</text></svg>`;
}

/** The files of this build that name Thiên Long, as another shop gets them. */
const FILES = {
  '/manifest.webmanifest': ({shop, url, own}) => {
    const logo = logoOf(shop, url);
    return file(JSON.stringify({
      name: shop.name, short_name: shop.name, start_url: own('/'), scope: '/', display: 'standalone', lang: 'de',
      background_color: '#ffffff', theme_color: shop.accent || '#ffffff',
      icons: [logo ? {src: logo, sizes: 'any'} : {src: own('/favicon.svg'), sizes: 'any', type: 'image/svg+xml'}],
    }), 'application/manifest+json');
  },
  '/favicon.svg': ({shop, url}) => {
    const logo = logoOf(shop, url);
    return logo ? new Response(null, {status: 302, headers: {Location: logo}}) : file(initial(shop), 'image/svg+xml');
  },
  '/robots.txt': ({url, tenant}) => {
    const closed = ['/admin', '/bep', '/superadmin', '/checkout', '/konto', '/api/'].map(path => `Disallow: ${path}\n`).join('');
    return file(`User-agent: *\n${closed}${tenant ? '' : `\nSitemap: ${url.origin}/sitemap.xml\n`}`, 'text/plain; charset=utf-8');
  },
  '/sitemap.xml': ({shop, url, tenant}) => {
    if (tenant) return nothing(404); // pages with ?tenant= stay out of the index
    const pages = SEARCHABLE.filter(path => path !== '/online-bestellen' /* the same page as / */ && (path !== '/tisch-reservieren' || shop.reservations));
    return file(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(path => `  <url><loc>${url.origin}${path.replace(/\w$/, '$&/')}</loc></url>`).join('\n')}\n</urlset>\n`, 'application/xml');
  },
};

/** The app without content. Without a shop it carries no name at all, never Thiên Long's. */
async function shell({env, url, path, status, shop, tenant, own}) {
  const title = TITLES[path.startsWith('/admin/') ? '/admin' : path];
  const logo = shop && logoOf(shop, url);
  const about = shop && `Online bestellen bei ${[shop.name, shop.address].filter(Boolean).join(', ')}.${shop.phone ? ` Telefon ${shop.phone}.` : ''}`;
  const page = new HTMLRewriter()
    .on('title', {element(tag) {
      tag.setInnerContent(shop ? (title ?? TITLES['/']).replace('{}', () => shop.name) : 'Online bestellen');
      if (shop) tag.after(`<meta name="description" content="${escape(about)}"/>`, {html: true});
    }})
    .on('meta[name="robots"]', {element(tag) { if (shop && !tenant && SEARCHABLE.includes(path)) tag.remove(); }})
    .on('meta[name="theme-color"]', {element(tag) { if (shop?.accent) tag.setAttribute('content', shop.accent); }})
    .on('link[rel="icon"]', {element(tag) {
      if (!shop) return void tag.remove();
      if (logo) tag.removeAttribute('type');
      tag.setAttribute('href', logo || own('/favicon.svg'));
    }})
    .on('link[rel="manifest"]', {element(tag) { if (shop) tag.setAttribute('href', own('/manifest.webmanifest')); else tag.remove(); }})
    .transform(await env.ASSETS.fetch(new URL('/app', url)));
  const headers = new Headers(page.headers);
  headers.delete('ETag'); // it stands for the untouched file
  for (const [name, value] of Object.entries(shop ? {'Cache-Control': 'no-cache'} : uncached(status))) headers.set(name, value);
  return new Response(page.body, {status: shop && !title ? 404 : status, headers});
}

/** The files as they were built. Cloudflare's docs disagree on whether _redirects still works behind a function, so the app's pages do not rely on it. */
async function flagship({env, next}, url) {
  const response = await next();
  return response.status === 404 && APP.test(url.pathname) ? env.ASSETS.fetch(new URL('/app', url)) : response;
}

export async function onRequest(context) {
  const {request, env, next} = context;
  const url = new URL(request.url);
  const asked = (url.searchParams.get('tenant') ?? '').toLowerCase();
  const tenant = SLUG.test(asked) ? asked : '';
  if (tenant ? tenant === FLAGSHIP : SHARED_HOSTS.test(url.hostname)) return flagship(context, url);
  // The file server reads // as /, so //favicon.svg is the same file.
  const path = url.pathname.replace(/\/+/g, '/').replace(/(.)\/$/, '$1');
  if (!['GET', 'HEAD'].includes(request.method) || /^\/api(\/|$)/.test(path)) return next();

  const found = await findShop(request, env, url, tenant);
  if (!found) return flagship(context, url);
  // Neither the icon nor the manifest is requested with the page's own ?tenant=.
  const own = address => address + (tenant && '?tenant=' + tenant);
  if (FILES[path]) return found.shop ? FILES[path]({...found, url, tenant, own}) : nothing(found.status);
  if (/\.[^/]+$/.test(path)) {
    const response = await next();
    return response.status === 404 ? nothing(404) : response; // the 404 page is Thiên Long's as well
  }
  return shell({...found, env, url, path, tenant, own});
}
