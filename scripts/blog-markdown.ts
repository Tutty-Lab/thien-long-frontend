// Turns src/blog/<address>.md into the data of one blog post. Used by the Vite plugin in vite.config.ts and by tests/blog.test.ts.
import {existsSync} from 'node:fs';
import {basename} from 'node:path';
import {marked} from 'marked';

export type Post = {slug: string; title: string; seoTitle: string; description: string; date: string; updated: string; image: string; alt: string; markdown:string; html: string};

const required = ['title', 'description', 'date', 'image', 'alt'] as const;

export function parsePost(file: string, source: string): Post {
  const slug = basename(file, '.md');
  const fail = (reason: string): never => { throw new Error(`src/blog/${slug}.md: ${reason}`); };
  const [, head, body] = source.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? fail('phần đầu phải nằm giữa hai dòng ---');
  const fields = Object.fromEntries(head.split('\n').filter(line => line.trim()).map(line => {
    const at = line.indexOf(':');
    return at < 1 ? fail(`dòng "${line}" thiếu dấu hai chấm`) : [line.slice(0, at).trim(), line.slice(at + 1).trim()];
  })) as Record<string, string>;

  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) fail('tên file chỉ dùng chữ thường không dấu, số và gạch nối');
  for (const name of required) if (!fields[name]) fail(`thiếu "${name}"`);
  for (const name of ['date', 'updated']) if (fields[name] && !/^\d{4}-\d{2}-\d{2}$/.test(fields[name])) fail(`"${name}" phải viết kiểu 2026-12-31`);
  if (!existsSync(new URL(`../public${fields.image}`, import.meta.url))) fail(`không có ảnh public${fields.image}`);

  return {
    slug, title: fields.title, seoTitle: fields.seoTitle || fields.title, description: fields.description,
    date: fields.date, updated: fields.updated || fields.date, image: fields.image, alt: fields.alt,
    markdown:body, html: marked.parse(body, {async: false}),
  };
}
