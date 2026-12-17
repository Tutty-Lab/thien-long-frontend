// Blog posts: one Markdown file each in src/blog/. The file name is the address, e.g. sushi.md -> /blog/sushi/.
// Files starting with "_" are templates. How to write one: see README.md.
import type {Post} from '../scripts/blog-markdown';
import {paths} from './landing-content';

export type {Post};

const files = import.meta.glob<Post>(['./blog/*.md', '!./blog/_*.md'], {eager: true, import: 'default'});

/** Newest first. */
export const posts = Object.values(files).sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug));
export const postPath = ({slug}: Post) => `${paths.blog}${slug}/`;
export const postAt = (path: string) => posts.find(post => postPath(post) === `${path.replace(/\/+$/, '')}/`);
