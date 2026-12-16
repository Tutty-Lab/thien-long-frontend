// One entry per public page: address, Google title and description, structured data.
// `/`, `/speisekarte/`, `/kontakt/` and `/impressum/` keep the address and title they had on the previous website,
// because Google ranks them under these. Descriptions are new, the old pages had none.
// scripts/prerender.mjs writes a finished HTML file for each of them after `vite build`.
import menuData from './data/speisekarte.json';
import {copy, paths, photos, restaurant, sushiGallery} from './landing-content';

export const siteUrl = (import.meta.env.VITE_SITE_URL ?? 'https://thienlongparadies.de').replace(/\/$/, '');

export type PageId = keyof typeof paths | 'notFound';
type Meta = {title: string; description: string; crumb: string; image?: string};

export const meta: Record<PageId, Meta> = {
  home: {
    title: 'Thien Long Restaurant – Asiatisches Restaurant in Heidenheim an der Brenz', crumb: 'Home', image: photos.hero,
    description: 'Vietnamesische und thailändische Küche, Sushi und Mittagstisch in Heidenheim an der Brenz. Olgastraße 5. Online bestellen oder Tisch reservieren.',
  },
  menu: {
    title: 'SPEISEKARTE – Thien Long Restaurant', crumb: 'Speisekarte', image: photos.menuHead,
    description: 'Pho, Tom Yam, Thai-Curry, knusprige Ente und Sushi: die ganze Speisekarte von Thien Long Paradies in Heidenheim mit Preisen und Mittagsmenüs.',
  },
  sushi: {
    title: 'Sushi in Heidenheim: Nigiri, Maki & Rolls – Thien Long Restaurant', crumb: 'Sushi', image: photos.sushiHead,
    description: 'Sushi in Heidenheim, von Hand gerollt: Fotos von Maki, Inside-Out, Tempura Rolls und Sashimi. Im Restaurant in der Olgastraße 5 oder zum Mitnehmen.',
  },
  order: {
    title: 'Online bestellen in Heidenheim – Thien Long Restaurant', crumb: 'Online bestellen',
    description: 'Vietnamesische und thailändische Gerichte und Sushi online bestellen und in der Olgastraße 5 in Heidenheim abholen.',
  },
  reserve: {
    title: 'Tisch reservieren in Heidenheim – Thien Long Restaurant', crumb: 'Tisch reservieren', image: photos.reserve,
    description: 'Tisch reservieren bei Thien Long Paradies, Olgastraße 5 in Heidenheim: telefonisch unter 07321 925 1054 oder per Anfrage. Mit Öffnungszeiten und Anfahrt.',
  },
  contact: {
    title: 'KONTAKT – Thien Long Restaurant', crumb: 'Kontakt', image: photos.feast,
    description: 'Thien Long Paradies, Olgastraße 5, 89518 Heidenheim an der Brenz. Telefon 07321 925 1054. Öffnungszeiten, Anfahrt und Kontakt.',
  },
  privacy: {title: 'Datenschutzerklärung – Thien Long Restaurant', crumb: 'Datenschutz', description: 'Datenschutzerklärung von Thien Long Paradies, Olgastraße 5, 89518 Heidenheim.'},
  imprint: {title: 'IMPRESSUM – Thien Long Restaurant', crumb: 'Impressum', description: 'Impressum und Anbieterkennung von Thien Long Paradies, Olgastraße 5, 89518 Heidenheim.'},
  notFound: {title: 'Seite nicht gefunden – Thien Long Restaurant', crumb: '', description: ''},
};

const normalize = (path: string) => `${path.replace(/\/+$/, '')}/`;

export function pageAt(path: string): PageId {
  const wanted = normalize(path);
  return (Object.keys(paths) as (keyof typeof paths)[]).find(id => paths[id] === wanted) ?? 'notFound';
}

const restaurantId = `${siteUrl}/#restaurant`;
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const restaurantData = {
  '@type': 'Restaurant', '@id': restaurantId, name: restaurant.name, alternateName: 'Thien Long Restaurant', url: `${siteUrl}/`,
  image: [photos.hero, photos.menuHead, photos.sushiHead].map(src => siteUrl + src),
  logo: `${siteUrl}/restaurant/logo-thien-long-tile.svg`,
  telephone: restaurant.phoneHref.replace('tel:', ''), email: restaurant.email,
  address: {'@type': 'PostalAddress', streetAddress: restaurant.street, postalCode: '89518', addressLocality: 'Heidenheim an der Brenz', addressRegion: 'Baden-Württemberg', addressCountry: 'DE'},
  servesCuisine: ['Vietnamesisch', 'Thailändisch', 'Sushi', 'Asiatisch'],
  openingHoursSpecification: restaurant.openings.flatMap(({days, times}) => times.map(([opens, closes]) => ({'@type': 'OpeningHoursSpecification', dayOfWeek: days.map(day => weekdays[day]), opens, closes}))),
  specialOpeningHoursSpecification: restaurant.closedDates.map(date => ({'@type': 'OpeningHoursSpecification', validFrom: date, validThrough: date, opens: '00:00', closes: '00:00'})),
  menu: siteUrl + paths.menu, acceptsReservations: siteUrl + paths.reserve,
  sameAs: [restaurant.instagram, restaurant.facebook],
};

export function structuredData(page: PageId) {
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
    image: sushiGallery.map(({src, width, height}, index) => ({'@type': 'ImageObject', contentUrl: siteUrl + src, width, height, name: copy.de.sushiPage.gallery[index].title, caption: copy.de.sushiPage.gallery[index].alt})),
  });
  if (page !== 'home' && page !== 'notFound') graph.push({
    '@type': 'BreadcrumbList',
    itemListElement: [{name: restaurant.name, item: `${siteUrl}/`}, {name: meta[page].crumb, item: siteUrl + paths[page]}].map((entry, index) => ({'@type': 'ListItem', position: index + 1, ...entry})),
  });
  return graph.length ? {'@context': 'https://schema.org', '@graph': graph} : null;
}

