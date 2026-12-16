// Runs after `vite build`. Writes one finished HTML file per public page, so that Google and link previews
// see texts, titles and structured data without running JavaScript. Also writes sitemap.xml, robots.txt, 404.html
// and app.html (the empty shell for /checkout and /admin).
import {mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
const serverBuild = join(root, 'node_modules/.prerender');
const {meta, paths, render, siteUrl, structuredData} = await import(pathToFileURL(join(serverBuild, 'entry-server.js')).href);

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

function head(page) {
  const {title, description} = meta[page];
  if (page === 'notFound') return `<title>${escape(title)}</title><meta name="robots" content="noindex"/>`;
  const url = siteUrl + paths[page];
  const data = structuredData(page);
  return [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}"/>`,
    '<meta name="robots" content="max-image-preview:large"/>',
    `<link rel="canonical" href="${url}"/>`,
    ...Object.entries({type: 'website', locale: 'de_DE', site_name: 'Thien Long Paradies', title, description, url, image: `${siteUrl}/restaurant/teilen.jpg`, 'image:width': '1200', 'image:height': '630'})
      .map(([name, content]) => `<meta property="og:${name}" content="${escape(content)}"/>`),
    '<meta name="twitter:card" content="summary_large_image"/>',
    data && `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean).join('');
}

function pageHtml(page, path) {
  // React puts image preloads in front of the markup; they belong in <head>.
  const [, preloads, body] = render(path).match(/^((?:<link [^>]*>)*)([\s\S]*)$/);
  return fill(head(page) + preloads, `<div id="root" data-page="${page}">${body}</div>`);
}

for (const [page, path] of Object.entries(paths)) {
  // The order app needs live data from the API, so only its <head> is finished.
  await write(`${path}index.html`, page === 'order' ? fill(head(page)) : pageHtml(page, path));
}
await write('menu/index.html', fill(head('order'))); // old address of the order app, canonical is /online-bestellen/
await write('404.html', pageHtml('notFound', '/404'));
await write('app.html', fill(`${emptyTitle}<meta name="robots" content="noindex"/>`));
await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.values(paths).map(path => `  <url><loc>${siteUrl}${path}</loc></url>`).join('\n')}\n</urlset>\n`);
await write('robots.txt', `User-agent: *\nDisallow: /admin\nDisallow: /checkout\nDisallow: /api/\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
await rm(serverBuild, {recursive: true});
console.log(`Prerendered ${Object.keys(paths).length} pages for ${siteUrl}`);
