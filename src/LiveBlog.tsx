import Markdown, { defaultUrlTransform } from 'react-markdown';
import { mediaUrl, translate } from './domain/media-contract';
import type { Article } from './domain/posts-contract';
import { posts } from './blog';
import { paths, type Language } from './landing-content';
import './article-body.css';

export function cover(p: Article, url = mediaUrl) {
  return p.cover_media_id
    ? url(p.cover_media_id)
    : posts.find((a) => a.slug === p.slug)?.image || '/restaurant/bun-cha.jpg';
}

export function LivePost({
  p,
  lang,
  imageUrl = mediaUrl,
}: {
  p: Article;
  lang: Language;
  imageUrl?: typeof mediaUrl;
}) {
  const title = translate(p.title, lang);
  const excerpt = translate(p.excerpt, lang);
  return (
    <article className="live-article" lang={lang}>
      <a href={paths.blog}>Blog</a>
      <h1>{title}</h1>
      {excerpt && <p className="article-intro">{excerpt}</p>}
      <img src={cover(p, imageUrl)} alt={title} />
      <div className="article-copy">
        <Markdown
          skipHtml
          urlTransform={(url, key) =>
            key === 'href' && /^tel:\+?[\d ()-]+$/.test(url) ? url : defaultUrlTransform(url)
          }
        >
          {translate(p.body, lang)}
        </Markdown>
      </div>
    </article>
  );
}
