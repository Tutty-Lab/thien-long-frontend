// Runs after `vite build`. Writes one finished HTML file per public page, so that Google and link previews
// see texts, titles and structured data without running JavaScript. Also writes sitemap.xml, robots.txt, 404.html
// app.html (the empty shell for /checkout, /konto, /admin, /superadmin and /bep) and shop-shell.html (for every page of another shop).
import {mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const fixture=process.env.BUILDOUT_FIXTURE==='1';
const dist = join(root, fixture?'output/prerender-check':'dist');
const serverBuild = join(root, fixture?'node_modules/.prerender-check':'node_modules/.prerender');
const {pageInfo, render, routes, siteUrl} = await import(pathToFileURL(join(serverBuild, 'entry-server.js')).href);

const template = await readFile(join(dist, 'index.html'), 'utf8');
const emptyTitle = '<title>Thien Long Paradies</title>';
const emptyRoot = '<div id="root"></div>';
for (const part of [emptyTitle, emptyRoot]) if (template.split(part).length !== 2) throw new Error(`index.html must contain ${part} exactly once`);

const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const write = async (file, content) => {
  await mkdir(dirname(join(dist, file)), {recursive: true});
  await writeFile(join(dist, file), content);
};
const fill = (head, body = emptyRoot) => template.replace(emptyTitle, () => head).replace(emptyRoot, () => body);

function head({page, post, title, description, path, data}) {
  if (page === 'notFound') return `<title>${escape(title)}</title><meta name="robots" content="noindex"/>`;
  const url = siteUrl + path;
  return [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}"/>`,
    '<meta name="robots" content="max-image-preview:large"/>',
    `<link rel="canonical" href="${url}"/>`,
    ...Object.entries({type: post ? 'article' : 'website', locale: 'de_DE', site_name: 'Thien Long Paradies', title, description, url, image: `${siteUrl}/restaurant/teilen.jpg`, 'image:width': '1200', 'image:height': '630'})
      .map(([name, content]) => `<meta property="og:${name}" content="${escape(content)}"/>`),
    '<meta name="twitter:card" content="summary_large_image"/>',
    data && `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean).join('');
}

// Only read published public content. Build without a server keeps the static pages.
const snapshots=new Map();
const origin=process.env.PUBLIC_CONTENT_ORIGIN;
const pick=x=>x?.de||x?.vi||x?.en;
if(origin){
 const get=async action=>{
  const r=await fetch(new URL('/api/index?action='+action,origin),{signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('Content API HTTP '+r.status);
  return r.json();
 };
 for(const slug of ['home','speisekarte','kontakt','impressum','datenschutz']){
  const page=await get('page&slug='+slug);
  if(page)snapshots.set(slug==='home'?'/':'/'+slug+'/',{page});
 }
 for(let n=1;n<=10000;n++){
  const posts=await get('posts&page='+n);
  if(n===1)snapshots.set('/blog/',{posts});
  for(const post of posts){
   if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(post.slug)||post.status!=='published')throw Error('Invalid post snapshot');
   const path='/blog/'+post.slug+'/';
   if(!routes.includes(path))routes.push(path);
   snapshots.set(path,{post});
  }
  if(posts.length<20)break;
 }
}
function pageHtml(path) {
  const info = pageInfo(path);
  const snapshot=snapshots.get(path),content=snapshot?.page||snapshot?.post;
  if(content){
   info.title=pick(content.seo_title)||pick(content.title)||info.title;
   info.description=pick(content.seo_description)||pick(content.excerpt)||info.description;
   if(snapshot.post){info.description=info.description||pick(content.body)?.slice(0,155)||info.title;info.path=path;info.page='post';info.post=snapshot.post;info.data=null}
  }
  const payload=snapshot?'<script id="site-snapshot" type="application/json">'+JSON.stringify(snapshot).replace(/</g,'\\u003c')+'</script>':'';
  // React puts image preloads in front of the markup; they belong in <head>.
  const [, preloads, body] = render(path,snapshot).match(/^((?:<link [^>]*>)*)([\s\S]*)$/);
  return fill(head(info) + preloads + payload, `<div id="root" data-page="${info.page}">${body}</div>`);
}

const orderHead = fill(head(pageInfo('/online-bestellen/')));
for (const path of routes) {
  // The order app needs live data from the API, so only its <head> is finished.
  await write(`${path}index.html`, path === '/online-bestellen/' ? orderHead : pageHtml(path));
}
await write('menu/index.html', orderHead); // old address of the order app, canonical is /online-bestellen/
await write('404.html', pageHtml('/404'));
await write('blog-shell.html',fill(emptyTitle));
// functions/_middleware.ts puts the shop's own <head> in the place of the comment.
let shell = fill('<!--shop-->');
for (const own of ['<link rel="icon" type="image/svg+xml" href="/favicon.svg"/>', '<link rel="manifest" href="/manifest.webmanifest"/>']) {
  if (shell.split(own).length !== 2) throw new Error(`index.html must contain ${own} exactly once`);
  shell = shell.replace(own, '');
}
await write('shop-shell.html', shell);
await write('app.html', fill(`${emptyTitle}<meta name="robots" content="noindex"/>`));
await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes.map(path => { const {post} = pageInfo(path); return `  <url><loc>${siteUrl}${path}</loc>${post ? `<lastmod>${post.updated}</lastmod>` : ''}</url>`; }).join('\n')}\n</urlset>\n`);
await write('robots.txt', `User-agent: *\nDisallow: /admin\nDisallow: /superadmin\nDisallow: /bep\nDisallow: /checkout\nDisallow: /api/\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
await rm(serverBuild, {recursive: true});
console.log(`Prerendered ${routes.length} pages for ${siteUrl}`);
