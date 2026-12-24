// Runs the built site in Cloudflare's local Pages runtime, with a stand-in for the API behind it, and checks what each
// shop gets: Thiên Long its finished pages unchanged, every other shop the empty app with its own name, icon and manifest.
// Needs dist/ from `npm run build`. Nothing here reaches a live site: the hosts below are only sent as Host headers.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import http from 'node:http';
import {createServer} from 'node:net';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const built = await readdir('dist', {recursive: true}).catch(() => []);
assert.ok(built.includes('app.html') && built.includes('_routes.json'), 'dist/ is missing or out of date: run `npm run build` first');

const BRAND = /thi[eê]n[\s-]*long|Olgastra|925\s?1054/i;
const anonymous = (text, where) => assert.equal(BRAND.exec(text)?.[0], undefined, where + ' names Thiên Long');
const shops = {
  'pho-viet': {name: 'Phố Việt', address: 'Teststr. 1, 89518 Heidenheim', phone: '07321 000000', logo: '', accent: '#b45309', reservations: true},
  'mit-logo': {name: 'Sushi Haus', address: '', phone: '', logo: '/api/index?action=media&id=c03937f2-292e-44c3-90e5-e12feba78ca0', accent: '', reservations: false},
  'fremdes-logo': {name: 'Bún Bò', address: '', phone: '', logo: 'https://bilder.example/logo.png', accent: '#ffff00', reservations: false},
  frech: {name: 'A & B "<script>alert(1)</script></title>', address: '"><img src=x onerror=alert(1)>', phone: '$& {}', logo: 'javascript:alert(1)', accent: 'red"/><b>', reservations: false},
};
// The first label of the host, or ?tenant=, picks the answer. "alt" is the API from before the shops, "alias" one more address of Thiên Long.
const api = `
const shops = ${JSON.stringify(shops)};
const others = {alt: {name: 'Thiên Long'}, alias: {slug: 'thien-long', name: 'Thiên Long'}};
let seen = [];
export default {async fetch(request) {
  const url = new URL(request.url), {action, tenant} = Object.fromEntries(url.searchParams);
  if (url.pathname === '/seen') { const all = seen; seen = []; return Response.json(all); }
  seen.push({host: url.hostname, action, tenant, visitor: request.headers.get('CF-Connecting-IP'), header: request.headers.get('Host'), origin: request.headers.get('Origin')});
  if (action !== 'restaurant') return Response.json({method: request.method, address: url.pathname + url.search, body: await request.text()});
  const slug = tenant ?? url.hostname.split('.')[0];
  if (slug === 'langsam') await new Promise(resolve => setTimeout(resolve, 15000));
  if (slug === 'kaputt') return new Response('Server error', {status: 500});
  if (slug === 'zuviel') return Response.json({error: 'Too many requests'}, {status: 429});
  if (shops[slug]) return Response.json({slug, ...shops[slug]});
  return others[slug] ? Response.json(others[slug]) : Response.json({error: 'Unknown tenant'}, {status: 404});
}};`;

const freePort = () => new Promise(resolve => {
  const server = createServer().listen(0, '127.0.0.1', () => { const {port} = server.address(); server.close(() => resolve(port)); });
});
const [apiPort, sitePort] = [await freePort(), await freePort()];
const log = [];
const running = [];
function wrangler(...args) {
  const child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args, '--ip', '127.0.0.1', '--inspector-port', '0', '--compatibility-date', '2026-06-01'],
    {stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', WRANGLER_REGISTRY_PATH: 'output/shops/registry'}});
  for (const stream of [child.stdout, child.stderr]) stream.on('data', data => log.push(String(data)));
  running.push(child);
}
const send = (port, host, path, {method = 'GET', body, headers} = {}) => new Promise((resolve, reject) => {
  const request = http.request({host: '127.0.0.1', port, path, method, headers: {Host: host, ...headers}}, response => {
    const chunks = [];
    response.on('data', chunk => chunks.push(chunk));
    response.on('end', () => { const bytes = Buffer.concat(chunks); resolve({status: response.statusCode, headers: response.headers, bytes, text: String(bytes)}); });
  });
  request.on('error', reject).end(body);
});
const get = (host, path, options) => send(sitePort, host, path, options);
const seen = async () => JSON.parse((await send(apiPort, 'localhost', '/seen')).text);
async function until(ready) {
  for (let tries = 0; tries < 120; tries++) {
    if (await ready().catch(() => false)) return;
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error('The local runtime did not start:\n' + log.join('').slice(-3000));
}

const unescape = text => text.replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
/** What the <head> of a shell says. The body has to be empty. */
function headOf(html) {
  assert.match(html, /<body><div id="root"><\/div><\/body>/);
  const one = pattern => { const found = [...html.matchAll(pattern)]; assert.ok(found.length < 2, String(pattern)); return found[0] && unescape(found[0][1]); };
  return {
    title: one(/<title>([^<]*)<\/title>/g), description: one(/<meta name="description" content="([^"]*)"/g), robots: one(/<meta name="robots" content="([^"]*)"/g),
    colour: one(/<meta name="theme-color" content="([^"]*)"/g), icon: one(/<link rel="icon"[^>]* href="([^"]*)"/g), manifest: one(/<link rel="manifest"[^>]* href="([^"]*)"/g),
    tags: [...html.slice(0, html.indexOf('</head>')).matchAll(/<([a-z]+)/g)].map(match => match[1]).join(' '),
  };
}

// Address of every HTML file in dist/, and every address that dist/_redirects sends to the app.
const files = new Map(built.filter(name => name.endsWith('.html')).map(name => name.replaceAll('\\', '/'))
  .map(name => ['/' + (name.endsWith('index.html') ? name.slice(0, -'index.html'.length) : name.slice(0, -'.html'.length)), name]));
for (const line of (await readFile('dist/_redirects', 'utf8')).split('\n')) {
  const [from, to, status] = line.trim().split(/\s+/);
  if (status === '200') files.set(from.replace('*', 'x'), to.slice(1) + '.html');
}
const branded = ['/manifest.webmanifest', '/favicon.svg', '/robots.txt', '/sitemap.xml'];
const summary = {};

try {
  await mkdir('output/shops', {recursive: true});
  await writeFile('output/shops/api.mjs', api);
  wrangler('dev', 'output/shops/api.mjs', '--name', 'shops-api', '--port', String(apiPort));
  await until(async () => (await send(apiPort, 'localhost', '/seen')).status === 200);
  wrangler('pages', 'dev', 'dist', '--port', String(sitePort), '--service', 'API=shops-api');
  await until(async () => (await get('localhost', '/api/index?action=bereit')).status === 200);
  await seen();

  // 1. Thiên Long: the files as they were built, and not one question to the API.
  const own = ['thien-long.pages.dev', 'a1b2c3.thien-long.pages.dev', 'thienlongparadies.de', 'www.thienlongparadies.de', 'thien-long.de', 'shop.thien-long.de', 'localhost:' + sitePort, '127.0.0.1:' + sitePort];
  let same = 0;
  for (const host of own) {
    for (const [path, name] of [...files, ...branded.map(path => [path, path.slice(1)]), ['/gibt-es-nicht', '404.html'], ['/blog/gibt-es-nicht/', 'blog-shell.html']]) {
      const {status, bytes} = await get(host, path);
      assert.equal(status, path === '/gibt-es-nicht' ? 404 : 200, host + path);
      assert.ok(bytes.equals(await readFile('dist/' + name)), `${host}${path} is not dist/${name}`);
      same++;
    }
  }
  assert.deepEqual(await seen(), [], 'Thiên Long must not wait for the API');
  assert.equal((await get('thien-long.pages.dev', '/kontakt')).headers.location, '/kontakt/');
  // The same shop under a name that has to be asked for, or with the API that is live today.
  for (const [host, path] of [['thien-long.pages.dev', '/kontakt/?tenant=thien-long'], ['alias.example', '/kontakt/'], ['alt.example', '/kontakt/'], ['thien-long.pages.dev', '/kontakt/?tenant=alt'], ['thien-long.pages.dev', '/kontakt/?tenant=%3Cb%3E']])
    assert.ok((await get(host, path)).bytes.equals(await readFile('dist/kontakt/index.html')), host + path);
  summary.thienLong = {hosts: own.length, identicalAnswers: same, lookups: 0};

  // 2. Every other shop, on its own domain and with ?tenant= on a shared one.
  const pages = {
    '/': 'Phố Việt · Bestellen', '/online-bestellen/': 'Phố Việt · Bestellen', '/tisch-reservieren/': 'Tisch reservieren · Phố Việt', '/kontakt/': 'Kontakt · Phố Việt',
    '/impressum/': 'Impressum · Phố Việt', '/datenschutz/': 'Datenschutz · Phố Việt',
  };
  const hidden = {
    '/menu/': 'Phố Việt · Bestellen', '/checkout': 'Phố Việt · Bestellen', '/checkout/': 'Phố Việt · Bestellen', '/konto/': 'Bestellungen · Phố Việt',
    '/admin': 'Phố Việt', '/admin/x': 'Phố Việt', '/bep': 'Bếp · Phố Việt', '/superadmin': 'Superadmin',
  };
  const nowhere = ['/gibt-es-nicht', '/blog/gibt-es-nicht/', '/administration', '//speisekarte/'];
  let answers = 0;
  for (const [host, query] of [['pho-viet.example', ''], ['thien-long.pages.dev', '?tenant=pho-viet'], ['thien-long.pages.dev', '?tenant=PHO-VIET']]) {
    const link = query.toLowerCase();
    for (const path of new Set([...Object.keys(pages), ...Object.keys(hidden), ...files.keys(), ...nowhere])) {
      const {status, headers, text} = await get(host, path + query);
      const where = host + path + query, title = pages[path] ?? hidden[path];
      assert.equal(status, title ? 200 : 404, where);
      anonymous(text, where);
      const head = headOf(text);
      assert.deepEqual([head.title, head.colour, head.icon, head.manifest], [title ?? 'Phố Việt · Bestellen', '#b45309', '/favicon.svg' + link, '/manifest.webmanifest' + link], where);
      assert.equal(head.description, 'Online bestellen bei Phố Việt, Teststr. 1, 89518 Heidenheim. Telefon 07321 000000.');
      assert.equal(head.robots, pages[path] && !query ? undefined : 'noindex', where);
      assert.deepEqual([headers['cache-control'], headers.etag], ['no-cache', undefined]);
      answers++;
    }
    for (const path of [...branded, '//favicon.svg', '//manifest.webmanifest', '/favicon.ico', '/apple-touch-icon.png', '/index.html', '/kontakt/index.html', '/404.html']) {
      anonymous((await get(host, path + query)).text, host + path + query);
      answers++;
    }
    const manifest = JSON.parse((await get(host, '/manifest.webmanifest' + query)).text);
    assert.deepEqual([manifest.name, manifest.short_name, manifest.start_url, manifest.theme_color, manifest.icons[0].src], ['Phố Việt', 'Phố Việt', '/' + link, '#b45309', '/favicon.svg' + link]);
    const icon = await get(host, '/favicon.svg' + query);
    assert.equal(icon.headers['content-type'], 'image/svg+xml');
    assert.match(icon.text, /fill="#b45309".*fill="#ffffff".*>P<\/text>/);
    const robots = (await get(host, '/robots.txt' + query)).text, sitemap = await get(host, '/sitemap.xml' + query);
    assert.equal(/Sitemap: http:\/\/pho-viet\.example\/sitemap\.xml/.test(robots), !query);
    assert.match(robots, /Disallow: \/admin\nDisallow: \/bep\n/);
    if (query) assert.equal(sitemap.status, 404);
    else assert.deepEqual([...sitemap.text.matchAll(/<loc>http:\/\/pho-viet\.example([^<]*)</g)].map(match => match[1]), ['/', '/tisch-reservieren/', '/kontakt/', '/impressum/', '/datenschutz/']);
    const head = await get(host, '/kontakt/' + query, {method: 'HEAD'});
    assert.deepEqual([head.status, head.text], [200, '']);
  }
  const asked = (await seen()).filter(({host, tenant}) => host === 'pho-viet.example' || tenant === 'pho-viet');
  assert.equal(asked.length, 2, 'one question per shop address and minute');
  for (const {host, header, visitor, origin} of asked) assert.deepEqual([header, /^(127\.0\.0\.1|::1)$/.test(visitor), origin], [host, true, null]);
  summary.otherShops = {answers, withoutThienLong: true, lookups: asked.length};

  // 3. Logos, and what owners may type into the fields.
  const withLogo = headOf((await get('mit-logo.example', '/')).text);
  assert.equal(withLogo.icon, shops['mit-logo'].logo);
  assert.equal((await get('mit-logo.example', '/favicon.svg')).headers.location, shops['mit-logo'].logo);
  assert.equal(withLogo.description, 'Online bestellen bei Sushi Haus.');
  assert.doesNotMatch((await get('mit-logo.example', '/sitemap.xml')).text, /tisch-reservieren/);
  assert.equal(headOf((await get('fremdes-logo.example', '/')).text).icon, shops['fremdes-logo'].logo);
  const plain = headOf((await get('pho-viet.example', '/')).text), rude = headOf((await get('frech.example', '/')).text);
  assert.equal(rude.title, shops.frech.name + ' · Bestellen');
  assert.equal(rude.description, `Online bestellen bei ${shops.frech.name}, ${shops.frech.address}. Telefon ${shops.frech.phone}.`);
  assert.deepEqual([rude.tags, rude.icon, rude.colour], [plain.tags, '/favicon.svg', '#ffffff']);
  assert.equal(JSON.parse((await get('frech.example', '/manifest.webmanifest')).text).name, shops.frech.name);
  assert.match((await get('frech.example', '/favicon.svg')).text, /fill="#c0532e".*>A<\/text>/);
  summary.fields = {logo: true, markupStaysText: true};

  // 4. A shop nobody knows, and an API that fails, refuses or hangs: no name at all, and nothing remembered.
  const nameless = (html, where) => {
    const {title, description, robots, icon, manifest} = headOf(html);
    assert.deepEqual([title, description, robots, icon, manifest], ['Online bestellen', undefined, 'noindex', undefined, undefined], where);
    anonymous(html, where);
  };
  for (const [host, query, expected] of [
    ['thien-long.pages.dev', '?tenant=gibt-es-nicht', 404], ['kaputt.example', '', 503], ['zuviel.example', '', 503], ['langsam.example', '', 503],
    ['thien-long.pages.dev', '?tenant=kaputt', 503], ['thien-long.pages.dev', '?tenant=zuviel', 503],
  ]) {
    const started = Date.now();
    const {status, headers, text} = await get(host, '/kontakt/' + query);
    assert.ok(Date.now() - started < 4000, host + ' took too long');
    assert.deepEqual([status, headers['cache-control'], headers['retry-after']], [expected, 'no-store', expected === 503 ? '30' : undefined], host + query);
    nameless(text, host + query);
    for (const path of branded) assert.deepEqual(await get(host, path + query).then(({status, text}) => [status, text]), [expected, ''], host + path + query);
  }
  summary.withoutShop = {unknown: 404, failing: 503, refusing: 503, hanging: 503};

  // 5. The API and the static folders are left alone.
  await seen();
  const order = {method: 'POST', body: '{"items":[]}', headers: {'Content-Type': 'application/json'}};
  for (const host of ['thien-long.pages.dev', 'pho-viet.example', 'kaputt.example'])
    assert.deepEqual(JSON.parse((await get(host, '/api/index?action=orders&tenant=pho-viet', order)).text), {method: 'POST', address: '/api/index?action=orders&tenant=pho-viet', body: order.body});
  assert.equal((await seen()).length, 3);
  const script = '/assets/' + built.map(name => name.replaceAll('\\', '/')).find(name => /^assets\/index-.*\.js$/.test(name)).slice('assets/'.length);
  const photo = '/' + built.map(name => name.replaceAll('\\', '/')).find(name => /^restaurant\/[^/]+\.(jpg|svg|webp)$/.test(name));
  for (const path of [script, photo]) assert.ok((await get('ungefragt.example', path)).bytes.equals(await readFile('dist' + path)), path);
  assert.deepEqual(await seen(), [], 'static folders must not start the function');
  summary.untouched = {api: true, staticFolders: true};

  // 6. The minute an answer stays fresh, with a clock that can be moved.
  const {onRequest} = await import('../functions/_middleware.js');
  const clock = Date.now;
  let minutes = 0, calls = 0, up = false;
  const ask = async () => (await onRequest({
    request: new Request('https://uhr.example/manifest.webmanifest'), next: () => assert.fail('must not reach the files'),
    env: {API: {fetch: async () => { calls++; if (!up) throw new Error('down'); return Response.json({slug: 'uhr', name: 'Uhr'}); }}},
  })).status;
  Date.now = () => clock() + minutes * 60_000;
  assert.deepEqual([await ask(), calls], [503, 1]);
  up = true;
  assert.deepEqual([await ask(), await ask(), calls], [200, 200, 2], 'a failure is asked again, an answer is kept');
  minutes = 2;
  assert.deepEqual([await ask(), calls], [200, 3], 'an old answer is renewed');
  minutes = 4;
  up = false;
  assert.deepEqual([await ask(), calls], [200, 4], 'an old answer beats none');
  Date.now = clock;
  summary.lookup = {keptSeconds: 60, staleOnFailure: true};

  // 7. Thiên Long's app pages open even if Cloudflare did not apply _redirects behind the function.
  const withoutRules = async (address, status = 404) => (await onRequest({
    request: new Request(address), next: async () => new Response('file', {status}), env: {ASSETS: {fetch: async target => new Response(new URL(target).pathname)}},
  })).text();
  for (const path of ['/admin', '/admin/x', '/bep', '/superadmin/', '/checkout']) assert.equal(await withoutRules('https://thien-long.pages.dev' + path), '/app', path);
  for (const path of ['/gibt-es-nicht', '/administration', '/']) assert.equal(await withoutRules('https://thien-long.pages.dev' + path), 'file', path);
  assert.equal(await withoutRules('https://thien-long.pages.dev/admin', 200), 'file');
  summary.appPagesWithoutRedirects = true;
  console.log(JSON.stringify({specification: 'One build, each shop its own pages', ...summary}, null, 2));
} finally {
  for (const child of running) child.kill();
}
