// One entry per public page: address, Google title and description, structured data. Blog posts bring theirs along (src/blog/*.md).
// `/`, `/speisekarte/`, `/kontakt/` and `/impressum/` keep the address they had on the previous website, because Google ranks them there.
// Titles say at once what there is to eat and end before Google cuts them off (60 characters, descriptions 120).
// scripts/prerender.mjs writes a finished HTML file for each of them after `vite build`.
import {postAt, postPath, posts, type Post} from './blog';
import menuData from './data/speisekarte.json';
import {copy, nearby, paths, photos, restaurant, sushiGallery} from './landing-content';
import {photoProps} from './photo-sizes';

export const siteUrl = (import.meta.env.VITE_SITE_URL ?? 'https://thienlongparadies.de').replace(/\/$/, '');

export type PageId = keyof typeof paths | 'post' | 'notFound';
type Meta = {title: string; description: string; crumb: string; image?: string};

/** "Mo–Do 11–15 und 16:30–22, Fr 11–22, Sa–So 12–22 Uhr" */
const openingLine = `${restaurant.openings.map(({times}, index) => `${['Mo–Do', 'Fr', 'Sa–So'][index]} ${times.map(range => range.map(time => time.replace(':00', '')).join('–')).join(' und ')}`).join(', ')} Uhr`;

const meta: Record<Exclude<PageId, 'post'>, Meta> = {
  home: {
    title: 'Thien Long: Asiatisches Restaurant & Sushi in Heidenheim', crumb: 'Home', image: photos.hero,
    description: 'Pho, Thai-Curry, knusprige Ente und Sushi. Olgastraße 5, Heidenheim. Tisch reservieren oder online bestellen.',
  },
  menu: {
    title: 'Speisekarte: Sushi, Pho, Curry & Ente in Heidenheim', crumb: 'Speisekarte', image: photos.menuHead,
    description: 'Alle Gerichte mit Preisen: Suppen, gebratene Nudeln, Rind, Ente, Thai-Curry und Sushi. Mittagsmenüs ab 8,90 €.',
  },
  sushi: {
    title: 'Sushi in Heidenheim: Nigiri, Maki & Inside-Out', crumb: 'Sushi', image: photos.sushiHead,
    description: 'Nigiri, Maki, Sashimi, Inside-Out und Tempura Rolls in der Olgastraße 5. Im Restaurant oder zum Mitnehmen.',
  },
  blog: {
    title: 'Blog: Sushi, Pho & Thai-Curry in Heidenheim', crumb: 'Blog',
    description: 'Kurz erklärt: Sushi-Sorten, Pho und Tom Yam, Thai-Curry, gebratene Nudeln und Mittagstisch in Heidenheim.',
  },
  order: {
    title: 'Sushi & asiatisches Essen online bestellen in Heidenheim', crumb: 'Online bestellen',
    description: 'Online bestellen, in der Olgastraße 5 in Heidenheim abholen: Sushi, vietnamesische und thailändische Gerichte.',
  },
  reserve: {
    title: 'Tisch reservieren in Heidenheim | Thien Long', crumb: 'Tisch reservieren', image: photos.reserve,
    description: 'Anrufen unter 07321 925 1054 oder online anfragen. Rund 70 Plätze drinnen, 50 draußen. Olgastraße 5.',
  },
  contact: {
    title: 'Thien Long Heidenheim: Öffnungszeiten & Anfahrt', crumb: 'Kontakt', image: photos.feast,
    description: `Olgastraße 5, 89518 Heidenheim, Tel. 07321 925 1054. ${openingLine}.`,
  },
  privacy: {title: 'Datenschutz | Thien Long Heidenheim', crumb: 'Datenschutz', description: 'Datenschutzerklärung von Thien Long Paradies, Olgastraße 5, 89518 Heidenheim.'},
  imprint: {title: 'Impressum | Thien Long Heidenheim', crumb: 'Impressum', description: 'Impressum und Anbieterkennung von Thien Long Paradies, Olgastraße 5, 89518 Heidenheim.'},
  notFound: {title: 'Seite nicht gefunden | Thien Long Heidenheim', crumb: '', description: ''},
};

const normalize = (path: string) => `${path.replace(/\/+$/, '')}/`;

export function pageAt(path: string): PageId {
  const wanted = normalize(path);
  return (Object.keys(paths) as (keyof typeof paths)[]).find(id => paths[id] === wanted) ?? (postAt(path) ? 'post' : 'notFound');
}

/** Everything the <head> of a page needs. */
export function pageInfo(path: string) {
  const page = pageAt(path);
  const post = postAt(path);
  if (post) return {page, post, title: post.seoTitle, description: post.description, path: postPath(post), data: structuredData(page, post)};
  return {page, title: meta[page as keyof typeof meta].title, description: meta[page as keyof typeof meta].description, path: page === 'notFound' ? '' : paths[page as keyof typeof paths], data: structuredData(page)};
}

/** All addresses with a finished HTML file, in the order of the sitemap. */
export const routes = [...Object.values(paths), ...posts.map(postPath)];

const restaurantId = `${siteUrl}/#restaurant`;
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const restaurantData = {
  '@type': 'Restaurant', '@id': restaurantId, name: restaurant.name, alternateName: 'Thien Long Restaurant', url: `${siteUrl}/`,
  image: [photos.hero, photos.menuHead, photos.sushiHead].map(src => siteUrl + src),
  logo: `${siteUrl}/restaurant/logo-thien-long-tile.svg`,
  telephone: restaurant.phoneHref.replace('tel:', ''), email: restaurant.email,
  address: {'@type': 'PostalAddress', streetAddress: restaurant.street, postalCode: '89518', addressLocality: 'Heidenheim an der Brenz', addressRegion: 'Baden-Württemberg', addressCountry: 'DE'},
  servesCuisine: ['Vietnamesisch', 'Thailändisch', 'Sushi', 'Asiatisch'],
  geo: {'@type': 'GeoCoordinates', ...restaurant.geo}, hasMap: restaurant.route, priceRange: '€€',
  areaServed: [
    {'@type': 'GeoCircle', geoMidpoint: {'@type': 'GeoCoordinates', ...restaurant.geo}, geoRadius: restaurant.serviceRadiusKm * 1000},
    ...['Heidenheim an der Brenz', ...nearby.map(({name}) => name)].map(name => ({'@type': 'City', name})),
  ],
  openingHoursSpecification: restaurant.openings.flatMap(({days, times}) => times.map(([opens, closes]) => ({'@type': 'OpeningHoursSpecification', dayOfWeek: days.map(day => weekdays[day]), opens, closes}))),
  specialOpeningHoursSpecification: restaurant.closedDates.map(date => ({'@type': 'OpeningHoursSpecification', validFrom: date, validThrough: date, opens: '00:00', closes: '00:00'})),
  menu: siteUrl + paths.menu, acceptsReservations: siteUrl + paths.reserve,
  sameAs: [restaurant.instagram, restaurant.facebook],
};

const publisher = {'@type': 'Restaurant', '@id': restaurantId, name: restaurant.name, url: `${siteUrl}/`, logo: `${siteUrl}/restaurant/logo-thien-long-tile.svg`};
const postData = (post: Post) => ({
  '@type': 'BlogPosting', '@id': `${siteUrl}${postPath(post)}#beitrag`, headline: post.title, description: post.description, inLanguage: 'de',
  url: siteUrl + postPath(post), mainEntityOfPage: siteUrl + postPath(post), image: siteUrl + post.image,
  datePublished: post.date, dateModified: post.updated, author: publisher, publisher,
});

function structuredData(page: PageId, post?: Post) {
  const graph: object[] = [];
  if (page === 'home' || page === 'reserve' || page === 'contact') graph.push(restaurantData);
  if (page === 'home') graph.push({'@type': 'WebSite', '@id': `${siteUrl}/#website`, url: `${siteUrl}/`, name: restaurant.name, inLanguage: 'de'});
  if (page === 'menu') graph.push({
    '@type': 'Menu', '@id': `${siteUrl}${paths[page]}#menu`, name: meta[page].crumb, url: siteUrl + paths[page], inLanguage: 'de',
    provider: {'@type': 'Restaurant', '@id': restaurantId, name: restaurant.name, url: `${siteUrl}/`},
    hasMenuSection: menuData.categories.map(category => ({
      '@type': 'MenuSection', name: category.title.de, ...(category.note && {description: category.note}),
      hasMenuItem: category.items.map(item => ({
        '@type': 'MenuItem', name: item.name, ...(item.text && {description: item.text}),
        offers: {'@type': 'Offer', price: item.price.replace(',', '.'), priceCurrency: 'EUR'},
      })),
    })),
  });
  if (page === 'sushi') graph.push({
    '@type': 'ImageGallery', '@id': `${siteUrl}${paths.sushi}#fotos`, name: copy.de.sushiPage.title, url: siteUrl + paths.sushi, inLanguage: 'de',
    about: {'@type': 'Restaurant', '@id': restaurantId, name: restaurant.name, url: `${siteUrl}/`},
    image: sushiGallery.map(({src}, index) => ({'@type': 'ImageObject', contentUrl: siteUrl + src, width: photoProps(src, '').width, height: photoProps(src, '').height, name: copy.de.sushiPage.gallery[index].title, caption: copy.de.sushiPage.gallery[index].alt})),
  });
  if (page === 'blog') graph.push({'@type': 'Blog', '@id': `${siteUrl}${paths.blog}#blog`, name: copy.de.blogPage.title, url: siteUrl + paths.blog, inLanguage: 'de', publisher, blogPost: posts.map(postData)});
  if (post) graph.push(postData(post));
  if (page !== 'home' && page !== 'notFound') graph.push({
    '@type': 'BreadcrumbList',
    itemListElement: [
      {name: restaurant.name, item: `${siteUrl}/`},
      ...(page === 'post' ? [{name: meta.blog.crumb, item: siteUrl + paths.blog}] : []),
      post ? {name: post.title, item: siteUrl + postPath(post)} : {name: meta[page as keyof typeof meta].crumb, item: siteUrl + paths[page as keyof typeof paths]},
    ].map((entry, index) => ({'@type': 'ListItem', position: index + 1, ...entry})),
  });
  return graph.length ? {'@context': 'https://schema.org', '@graph': graph} : null;
}

