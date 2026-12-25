// One deployment serves every shop. Thiên Long's website is a set of finished files; any other shop gets its own title,
// icon and data written into an empty page here, so nobody sees Thiên Long's name first.
import {publicPage, shopHead, shopRobots, shopSitemap} from '../src/shop-head';
import {FLAGSHIP, shopAt} from '../src/lib/tenant';
import type {ShopState} from '../src/lib/shop';

type Fetcher = {fetch: (input: URL) => Promise<Response>};
type Context = {request: Request; env: {ASSETS: Fetcher; API?: Fetcher}; next: () => Promise<Response>};

/** Pages without a file of their own: the app in them finds its way by the address. Rules in _redirects do not reach a request that runs through here. */
const APP = /^\/(?:admin(?:\/.*)?|superadmin|bep|checkout|konto)$/;

const page = (body: string, status: number, type = 'text/html') => new Response(body, {status, headers: {
  'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
}});

export async function onRequest({request, env, next}: Context) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (!['GET', 'HEAD'].includes(request.method) || path.startsWith('/api/')) return next();
  const {tenant, flagship} = shopAt(url);
  if (flagship || path === '/superadmin') return APP.test(path) ? env.ASSETS.fetch(new URL('/app', url)) : next();
  if (path === '/robots.txt') return page(shopRobots(url.origin), 200, 'text/plain');
  if (path === '/sitemap.xml') return page(shopSitemap(url.origin), 200, 'application/xml');
  if (/\.\w+$/.test(path)) {
    const file = await next();
    if (file.status !== 404) return file; // the page for missing files is Thiên Long's
  }

  const [shell, answer] = await Promise.all([
    env.ASSETS.fetch(new URL('/shop-shell', url)).then(response => response.text()),
    env.API?.fetch(new URL('/api/index?action=restaurant' + (tenant && '&tenant=' + tenant), url)).catch(() => undefined),
  ]);
  const fill = (head: string, language = 'de') => shell.replace('<!--shop-->', () => head).replace('<html lang="de">', `<html lang="${language}">`);
  // Unknown shop, or the API is away for a moment: the page itself says so and tries again.
  if (!answer?.ok) return page(fill('<title>Online bestellen</title><meta name="robots" content="noindex"/>'), answer?.status === 404 ? 404 : 503);
  const shop = await answer.json() as ShopState;
  const known = !!publicPage(path);
  // On a shared host the address is not the shop's own, and Thiên Long is to be found at its own website.
  const indexed = known && !tenant && shop.slug !== FLAGSHIP;
  return page(fill(shopHead(shop, path, {origin: url.origin, indexed}), shop.language), known || APP.test(path) ? 200 : 404);
}
