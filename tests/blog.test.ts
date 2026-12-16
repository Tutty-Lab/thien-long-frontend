import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import test from 'node:test';
import {parsePost} from '../scripts/blog-markdown';
import menu from '../src/data/speisekarte.json';
import {dishCards, paths} from '../src/landing-content';

const folder = new URL('../src/blog/', import.meta.url);
const posts = readdirSync(folder).filter(file => file.endsWith('.md') && !file.startsWith('_')).map(file => parsePost(file, readFileSync(new URL(file, folder), 'utf8')));

test('blog posts fit into a Google result', () => {
  for (const post of posts) {
    assert.ok(post.seoTitle.length <= 60, `${post.slug}: seoTitle dài ${post.seoTitle.length} ký tự, tối đa 60`);
    assert.ok(post.description.length <= 120, `${post.slug}: description dài ${post.description.length} ký tự, tối đa 120`);
  }
});

test('links in blog posts lead to existing pages', () => {
  const pages = [...Object.values(paths), ...posts.map(({slug}) => `${paths.blog}${slug}/`)];
  for (const {href} of dishCards) assert.ok(pages.includes(href), `Aus unserer Küche: không có trang ${href}`);
  const anchors = ['mittagstisch', 'sushi', ...menu.categories.map(({id}) => id)];
  for (const {slug, html} of posts) for (const [, link] of html.matchAll(/href="(\/[^"]*)"/g)) {
    const [page, anchor] = link.split('#');
    assert.ok(pages.includes(page), `${slug}: không có trang ${page}`);
    if (anchor) assert.ok(anchors.includes(anchor), `${slug}: không có mục #${anchor}`);
  }
});
