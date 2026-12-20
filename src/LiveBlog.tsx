import Markdown from 'react-markdown';
import { mediaUrl } from './domain/media-contract';
import type { Article } from './domain/posts-contract';
import { translate } from './PublicBlocks';
import { posts } from './blog';
import { paths, type Language } from './landing-content';

export function cover(p: Article) {
  return p.cover_media_id
    ? mediaUrl(p.cover_media_id)
    : posts.find((a) => a.slug === p.slug)?.image || '/restaurant/bun-cha.jpg';
}
export function LivePost({ p, lang }: { p: Article; lang: Language }) {
  const title = translate(p.title, lang);
  return (
    <article className="rh-legal">
      <a href={paths.blog}>Blog</a>
      <h1>{title}</h1>
      <img src={cover(p)} alt={title} style={{ width: '100%', maxHeight: 420, objectFit: 'cover' }} />
      <Markdown skipHtml>{translate(p.body, lang)}</Markdown>
    </article>
  );
}
