import { apiUrl, withTenant } from './lib/tenant';
import Markdown, { type Components } from 'react-markdown';
import { useEffect, useState } from 'react';
import { dishCards, copy, paths, restaurant, type Language } from './landing-content';
import { Hours } from './site-parts';
import menuData from './data/speisekarte.json';
import { mediaUrl, translate, type Localized } from './domain/media-contract';
import type { SitePage } from './domain/pages-contract';
import './public-blocks.css';
import './article-body.css';
export { translate };
export function seo(title: string, description: string) {
  if (title) document.title = title;
  if (description) {
    let el = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!el) {
      el = document.createElement('meta');
      el.name = 'description';
      document.head.append(el);
    }
    el.content = description;
  }
}
export function usePublic<T>(action: string, initial?: T) {
  const [data, set] = useState(initial);
  useEffect(() => {
    if (!action) return;
    const controller = new AbortController();
    fetch(apiUrl(action), { signal: controller.signal })
      .then((r) => {
        if (r.status === 404) return undefined;
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((x) => {
        if (!controller.signal.aborted) set(x);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [action]);
  return data;
}
export const pageSlugs: Record<string, string> = {
  home: 'home',
  menu: 'speisekarte',
  contact: 'kontakt',
  imprint: 'impressum',
  privacy: 'datenschutz',
};
/** Links inside a text stay with the shop as well. */
const linked: Components = {
  a: ({ href = '', title, children }) => <a href={withTenant(href)} title={title}>{children}</a>,
};
export function PublicBlocks({
  page,
  language,
  url = mediaUrl,
}: {
  page: SitePage;
  language: Language;
  url?: (id: string) => string;
}) {
  const c = copy[language],
    t = (v?: Localized) => translate(v, language);
  return (
    <div className="public-blocks">
      {t(page.title) && <h1>{t(page.title)}</h1>}
      {page.blocks
        .filter((b) => b.visible)
        .map(({ id, type, data: d }) => {
          const title = t(d.heading),
            body = t(d.body);
          const category = type === 'menu_preview' && menuData.categories.find((x) => x.id === d.categorySlug);
          if (type === 'spacer') return <div key={id} style={{ height: d.size }} />;
          return (
            <section className={'block-' + type} key={id}>
              {d.images.length > 0 && (
                <div className="block-images">
                  {d.images.map((image) => (
                    <img key={image} loading="lazy" src={url(image)} alt={t(page.mediaAlt?.[image]) || title} />
                  ))}
                </div>
              )}
              <div>
                {title && <h2>{title}</h2>}
                {type === 'richtext' ? (
                  <div className="article-copy"><Markdown skipHtml components={linked}>{body}</Markdown></div>
                ) : type === 'cards' ? (
                  <div className="block-cards">
                    {body
                      .split('\n')
                      .filter(Boolean)
                      .map((v, i) => (
                        <p key={i}>{v}</p>
                      ))}
                  </div>
                ) : (
                  body && <p>{body}</p>
                )}
                {type === 'hours' && <Hours title={c.hours} days={c.days} />}
                {type === 'cards' && !!d.items?.length && (
                  <div className="block-cards">
                    {d.items.map((item, i) => (
                      <div key={i}>
                        {item.mediaId && (
                          <img
                            loading="lazy"
                            src={url(item.mediaId)}
                            alt={t(page.mediaAlt?.[item.mediaId]) || t(item.title)}
                          />
                        )}
                        <h3>{item.href ? <a href={withTenant(item.href)}>{t(item.title) || item.href}</a> : t(item.title)}</h3>
                        {t(item.text)}
                      </div>
                    ))}
                  </div>
                )}
                {type === 'map' && d.query ? (
                  <a href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(d.query)}>
                    {d.query} · {c.directions}
                  </a>
                ) : (
                  type === 'map' && (
                    <a href={restaurant.route}>
                      {restaurant.street}, {restaurant.city} · {c.directions}
                    </a>
                  )
                )}
                {category ? (
                  <>
                    <h3>{category.title[language]}</h3>
                    {category.items.slice(0, d.limit || 3).map((item) => (
                      <p lang="de" key={item.no + item.name}>
                        {item.name} · {item.price} €
                      </p>
                    ))}
                    <a href={paths.menu + '#' + category.id}>{c.nav.menu}</a>
                  </>
                ) : (
                  type === 'menu_preview' && (
                    <>
                      <div className="block-cards">
                        {c.dishes.slice(0, d.limit || 3).map((dish, i) => (
                          <a key={i} href={dishCards[i].href}>
                            <img loading="lazy" src={dishCards[i].src} alt="" />
                            {dish.title}
                          </a>
                        ))}
                      </div>
                      <a href={paths.menu}>{c.nav.menu}</a>
                    </>
                  )
                )}
                {d.href && <a href={withTenant(d.href)}>{t(d.label) || d.href}</a>}
              </div>
            </section>
          );
        })}
    </div>
  );
}
