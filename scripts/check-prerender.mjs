// TL-F20 / TL-F22. Exercise the normal renderer against a disposable public content API.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { build } from 'vite';
const id = '11111111-1111-4111-8111-111111111111';
const api = createServer((req, res) => {
  const q = new URL(req.url, 'http://localhost').searchParams;
  const title = { de: 'SEO Berlin & Küche' };
  const page = {
    title,
    seo_description: { de: 'Test page' },
    blocks: [{ id, type: 'hero', visible: true, data: { images: [], body: { de: 'Test block' } } }],
  };
  const post = {
    id,
    slug: 'test-beitrag',
    status: 'published',
    title,
    body: { vi: '**Test Markdown** </script>' },
  };
  const result = q.get('action') === 'posts' ? [post] : q.get('slug') === 'kontakt' ? page : null;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(result));
});
api.listen(0, '127.0.0.1');
await once(api, 'listening');
try {
  process.env.PUBLIC_CONTENT_ORIGIN = 'http://127.0.0.1:' + api.address().port;
  await build({ build: { outDir: 'output/prerender-check', emptyOutDir: true } });
  await build({
    build: { ssr: 'src/entry-server.tsx', outDir: 'node_modules/.prerender-check', emptyOutDir: true },
  });
  process.env.BUILDOUT_FIXTURE = '1';
  await import('./prerender.mjs');
  const file = (path) => readFile('output/prerender-check/' + path, 'utf8');
  const page = await file('kontakt/index.html'),
    post = await file('blog/test-beitrag/index.html');
  assert.match(page, /<title>SEO Berlin &amp; Küche<\/title>/);
  assert.match(page, /name="description" content="Test page"/);
  assert.match(page, /<p>Test block<\/p>/);
  assert.match(post, /<strong>Test Markdown<\/strong>/);
  assert.match(post, /rel="canonical" href="[^"]+\/blog\/test-beitrag\/"/);
  assert.doesNotMatch(post, /noindex|Markdown\*\* <\/script>/);
  assert.match(await file('sitemap.xml'), /\/blog\/test-beitrag\//);
  console.log(JSON.stringify({ cms: true, seo: true, markdown: true, fallback: true, sitemap: true }));
} finally {
  api.close();
}
