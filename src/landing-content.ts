// Texts, photos and contact details of the website. Edit copy here, layout in site-pages.tsx.
// The dishes of /speisekarte/ are in data/speisekarte.json.
export type Language = 'de' | 'vi' | 'en';

export const paths = {
  home: '/',
  menu: '/speisekarte/',
  sushi: '/sushi/',
  blog: '/blog/',
  order: '/online-bestellen/',
  reserve: '/tisch-reservieren/',
  contact: '/kontakt/',
  imprint: '/impressum/',
  privacy: '/datenschutz/',
};

const photo = (name: string) => `/restaurant/landing/${name}.webp`;

export const restaurant = {
  name: 'Thien Long Paradies',
  street: 'Olgastraße 5',
  city: '89518 Heidenheim an der Brenz',
  phone: '07321 – 925 1054',
  phoneHref: 'tel:+4973219251054',
  fax: '07321 – 925 1053',
  email: 'info@thienlongparadies.de',
  route: 'https://www.google.com/maps/search/?api=1&query=Thien+Long+Paradies+Olgastra%C3%9Fe+5+Heidenheim',
  geo: { latitude: 48.6795, longitude: 10.152 },
  serviceRadiusKm: 30,
  instagram: 'https://www.instagram.com/thienlong.paradies/',
  facebook: 'https://www.facebook.com/Thienlongparadies/',
  // 0 = Sunday. Shown on the pages, offered in the reservation form and sent to Google: change it only here.
  openings: [
    { days: [1, 2, 3, 4], times: [['11:00', '15:00'], ['16:30', '22:00']] },
    { days: [5], times: [['11:00', '22:00']] },
    { days: [6, 0], times: [['12:00', '22:00']] },
  ],
  // Days the restaurant stays closed. The notice (`closedNotice`) disappears after the last one.
  closedDates: ['2026-12-24', '2026-12-25', '2026-12-31', '2027-01-01'],
};

/** Towns within 30 km, shown on /kontakt/ with a link to the route. `km` is the distance as the crow flies. */
export const nearby = [
  { name: 'Herbrechtingen', km: 6 }, { name: 'Steinheim am Albuch', km: 7 }, { name: 'Königsbronn', km: 8 }, { name: 'Nattheim', km: 9 },
  { name: 'Giengen an der Brenz', km: 9 }, { name: 'Gerstetten', km: 12 }, { name: 'Oberkochen', km: 12 }, { name: 'Neresheim', km: 16 },
  { name: 'Niederstotzingen', km: 16 }, { name: 'Böhmenkirch', km: 16 }, { name: 'Essingen', km: 17 }, { name: 'Sontheim an der Brenz', km: 18 },
  { name: 'Aalen', km: 18 }, { name: 'Dischingen', km: 19 }, { name: 'Langenau', km: 20 }, { name: 'Heubach', km: 20 },
  { name: 'Gundelfingen an der Donau', km: 21 }, { name: 'Lauingen', km: 24 }, { name: 'Geislingen an der Steige', km: 24 }, { name: 'Bopfingen', km: 25 },
  { name: 'Günzburg', km: 25 }, { name: 'Dillingen an der Donau', km: 28 }, { name: 'Schwäbisch Gmünd', km: 29 },
];
export const routeFrom = (town: string) => `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(town)}&destination=${encodeURIComponent(`${restaurant.name}, ${restaurant.street}, ${restaurant.city}`)}`;

export const photos = {
  hero: photo('hero'),
  heroMobile: photo('hero-mobil'),
  welcome: photo('willkommen'),
  kitchen: photo('kueche'),
  sushi: photo('sushi'),
  feast: photo('feiern'),
  menuHead: photo('kopf-speisekarte'),
  sushiHead: photo('kopf-sushi'),
  reserve: photo('service'),
  team: photo('team'),
  teamMobile: photo('team-mobil'),
  sushiServed: photo('galerie-service'),
};

// "Aus unserer Küche" on the home page: each card opens a blog post (src/blog/). Order matches `dishes` in every language below.
export const dishCards = [
  { src: photo('karte-sushi'), href: `${paths.blog}sushi-heidenheim-nigiri-maki-inside-out/` },
  { src: photo('karte-wok'), href: `${paths.blog}gebratene-nudeln-heidenheim/` },
  { src: photo('karte-suppen'), href: `${paths.blog}pho-tom-yam-tom-kha/` },
  { src: photo('karte-dampf'), href: `${paths.blog}bo-xao-sa-rindfleisch-zitronengras/` },
  { src: photo('karte-curry'), href: `${paths.blog}curry-heidenheim/` },
  { src: photo('karte-mitnehmen'), href: `${paths.blog}asiatisch-zum-mitnehmen-heidenheim/` },
];

// Slides "Worauf haben Sie Lust?" at the end of the home page. `category` is an id in data/speisekarte.json and gives title and
// lowest price. Order matches `cravings` in every language below.
export const cravings = [
  { src: photo('lust-inside-out'), category: 'inside-out' },
  { src: photo('lust-reis'), category: 'reis' },
  { src: photo('lust-ente'), category: 'ente' },
  { src: photo('lust-nudeln'), category: 'nudeln' },
  { src: photo('lust-sashimi'), category: 'sashimi' },
];

// Photo page /sushi/. Order matches `gallery` in every language below; `size` is the width on desktop.
export const sushiGallery = [
  { src: photo('galerie-lachs'), size: 'third' },
  { src: photo('galerie-maki'), size: 'third' },
  { src: photo('galerie-tempura'), size: 'third' },
  { src: photo('galerie-inside-out'), size: 'full' },
  { src: photo('galerie-staebchen'), size: 'half' },
  { src: photo('galerie-platten'), size: 'half' },
] as const;

// Photo beside a category on /speisekarte/.
export const categoryPhotos: Record<string, string> = {
  vorspeisen: photo('karte-suppen'), nudeln: photo('karte-wok'), rind: photo('karte-dampf'), reis: photo('lust-reis'), ente: photo('lust-ente'), 'thai-curry': photo('karte-curry'),
  nigiri: photo('sushi'), 'inside-out': photo('sushi-staebchen'), tempura: photo('karte-sushi'),
};

// Lunch posters. `text` is read out by screen readers and search engines: change it together with the image.
export const lunchMenus = [
  {
    title: 'Mittagsmenü I', src: photo('mittagsmenue-1'),
    text: 'Menü I: Rindfleisch mit Zwiebeln, Karotten, Paprika und Reis (scharf), 9,90 €. Menü II: Paniertes Hühnerfleisch mit Gemüse in pikanter Soße und Reis, 9,50 €. Menü III: Gebratenes Rindfleisch mit Zitronengrasmarinade, dazu Reisnudeln, Salat, geröstete Zwiebeln, Erdnüsse und Limettendressing, 9,90 €. Menü IV: Gebratene Reisbandnudeln mit verschiedenem Gemüse und Hühnerfleisch, 9,50 €, oder Rindfleisch, 9,90 €. Menü V: Zartes Hühnerbrustfilet (oder Tofu) mit frischen Salaten, gerösteten Zwiebeln, Erdnüssen, Erdnusssoße und Reis, 8,90 €.',
  },
  {
    title: 'Mittagsmenü II', src: photo('mittagsmenue-2'),
    text: 'Menü I: Gebratenes Rindfleisch mit verschiedenem Gemüse in süß-saurer Tamarindensoße und Reis, 9,90 €. Menü II: Hühnerfleisch Chop-Suey mit verschiedenem Gemüse und Reis, 8,90 €. Menü III: Gebratene Garnelen in Zitronengrasmarinade mit Reisnudeln, frischen Salaten, gerösteten Zwiebeln, Erdnüssen und Limettendressing, 10,90 €. Menü IV: Rindfleisch mit frischen Salaten, gerösteten Zwiebeln, Erdnüssen in gelber Currysoße und Reis (leicht scharf), 9,90 €. Menü V: Gebratenes Hühnerfleisch mit Kartoffeln, Karotten, Süßkartoffeln und Kokosmilch in Massaman-Currysoße und Reis (scharf), 9,90 €.',
  },
  {
    title: 'Mittagsmenü III', src: photo('mittagsmenue-3'),
    text: 'Menü I: Gebratenes Rindfleisch mit verschiedenem Gemüse in Pflaumensoße und Reis, 10,90 €. Menü II: Gebratenes Hühnerfleisch mit Peperoni, Zitronengras, verschiedenem Gemüse und Reis (scharf), 8,90 €. Menü III: Mariniertes, gegrilltes Hühnerfleisch mit Limettenblättern, dazu Reisnudeln, Salat, geröstete Zwiebeln, Erdnüsse und Limettendressing, 9,90 €. Menü IV: Gebratene Glasnudeln mit verschiedenem Gemüse und Hühnerfleisch, 9,90 €, oder Rindfleisch, 10,90 €. Menü V: Paniertes Hühnerfleisch mit verschiedenem Gemüse in Mangosoße und Reis, 10,90 €.',
  },
  {
    title: 'Mittagsmenü V', src: photo('mittagsmenue-5'),
    text: 'Menü I: Gebratenes Rindfleisch mit Zitronengras, Peperoni, verschiedenem Gemüse und Reis (scharf), 9,90 €. Menü II: Paniertes Hühnerfleisch mit verschiedenem Gemüse in Pflaumensoße und Reis, 9,50 €. Menü III: Frittierte vietnamesische Frühlingsrollen mit Reisnudeln, frischen Salaten, Minzblättern, gerösteten Zwiebeln, Erdnüssen und Limettendressing, 9,90 €. Menü IV: Knuspriges Hühnerfleisch mit frischen Salaten, gerösteten Zwiebeln, Erdnüssen, Erdnusssoße und Reis, 9,50 €. Menü V: Paniertes Hühnerfleisch mit Gemüse in Avocadosoße, serviert mit Reis, 9,50 €.',
  },
  {
    title: 'Sushi Mittagsmenü', src: photo('mittagsmenue-sushi'),
    text: 'Sushi Menü 1: 6 Maki Lachs, 6 Maki Avocado, 1 Nigiri Lachs, 1 Nigiri Avocado, 12,90 €. Sushi Menü 2: 6 Maki Lachs und Avocado, 8 IO Thunfisch, Gurke, Sesam, 13,90 €. Sushi Menü 3: 6 Maki Gurke, 8 IO panierte Hühnerbrust, Gurke, Mayo, Sesam, 12,90 €. Sushi Menü 4: 8 IO Lachs, Avocado, Sesam; 6 panierte Rolls mit gekochtem Thunfisch, Lauch, Gurke, Philadelphia, 14,90 €. Sushi Menü 5: 6 Maki Gurke, 6 panierte Rolls mit Avocado, Gurke, Rettich, Kürbis, 12,90 €. Sushi Menü 6: 3 Maki Rettich, 3 Maki Kürbis, 3 Maki Avocado, 3 Maki Gurke, 4 IO Avocado, 4 IO Gurke, 13,90 €.',
  },
];

type Card = { title: string; text: string };
type Shot = Card & { alt: string };
type PageCopy = { title: string; intro: string; alt: string };
type Panel = { title: string; text: string[]; action: string; alt: string };
export type Copy = {
  skip: string; home: string; navigation: string; openMenu: string; closeMenu: string; previous: string; next: string;
  order: string; reserve: string; legal: string; privacy: string; cookies: string; directions: string; contact: string; fax: string;
  nav: { home: string; menu: string; sushi: string; blog: string };
  closedNotice: string;
  heroAlt: string;
  welcome: string; slogan: string; intro: string[];
  hours: string; days: string[];
  kitchen: Panel;
  sushi: Panel;
  story: Panel;
  feast: Panel;
  team: Panel;
  welcomeAlt: string;
  dishesTitle: string; dishes: Card[];
  lunchTitle: string; lunchNote: string; enlarge: string;
  cravingsTitle: string; cravings: string[]; from: string;
  arrival: { title: string; text: string[]; towns: string; note: string };
  blogPage: { title: string; intro: string; german: string; read: string; more: string; visit: string };
  menuPage: PageCopy; sushiPage: PageCopy & { gallery: Shot[]; served: Shot }; reservePage: PageCopy;
  categories: string; germanNames: string; codes: string; toSushi: string; toPhotos: string;
  reserveCall: string;
  form: { date: string; time: string; pickDate: string; closed: string; people: string; name: string; phone: string; note: string; submit: string; hint: string; sent: string };
  notFound: { title: string; text: string };
};

export const copy: Record<Language, Copy> = {
  de: {
    skip: 'Zum Inhalt', home: 'Zur Startseite', navigation: 'Hauptnavigation', openMenu: 'Menü öffnen', closeMenu: 'Menü schließen', previous: 'Zurück', next: 'Weiter',
    order: 'Online bestellen', reserve: 'Tisch reservieren', legal: 'Impressum', privacy: 'Datenschutz', cookies: 'Cookie-Einstellungen', directions: 'Route planen', contact: 'Kontakt', fax: 'Fax',
    nav: { home: 'Home', menu: 'Menü', sushi: 'Sushi', blog: 'Blog' },
    closedNotice: 'Betriebsferien: Am 24. und 25. Dezember 2026 sowie am 31. Dezember 2026 und 1. Januar 2027 bleibt unser Restaurant geschlossen. An diesen Tagen sind auch keine Online-Bestellungen möglich.',
    heroAlt: 'Gastraum mit geflochtenen Laternen, Bambus und Felswänden',
    // Welcome, "Klassische Tradition" and "Unsere Geschichten" come from the previous website. Google knows them: keep the wording.
    welcome: 'Herzlich willkommen beim Thien Long Paradies Restaurant', slogan: 'Ein echtes Feinschmecker-Paradies in Deutschland',
    intro: [
      'Mit großer Liebe für asiatische Gerichte und traditionelle Küche bringt Thien Long besten kulinarischen Genuss im À-la-carte-Restaurant für alle Gäste.',
      'Ob Sie Gourmet, Sushi-Liebhaber, Fan von vietnamesischer Küche oder Vegetarier sind, unser vielfältiges Angebot bietet immer für jeden Geschmack das Passende. Eine Speisekarte für Kinder ist immer verfügbar.',
    ],
    hours: 'Öffnungszeiten', days: ['Montag bis Donnerstag', 'Freitag', 'Samstag und Sonntag'],
    welcomeAlt: 'Zartes Fleisch in Scheiben mit Reis und Salat in einer Keramikschale',
    kitchen: {
      title: 'Klassische Tradition',
      text: [
        'In der Küche unseres Restaurants geht es um frisches Rohmaterial und authentische Zutaten. Alle Gerichte werden mit perfekten Rezepten zubereitet. Bitte wählen Sie passend zu Ihrem Geschmack die beliebten Gerichte und genießen Sie den „Taste of Paradies“.',
        'Pho Bo und Bo Xao Sa kommen aus Vietnam, Tom Yam und Curry aus Thailand. Dazu gibt es knusprige Ente, zum Beispiel mit Erdnuss-, Mango- oder Süß-Sauer-Soße.',
      ],
      action: 'Speisekarte ansehen', alt: 'Zwei Schalen Suppe mit Kräutern werden serviert',
    },
    sushi: {
      title: 'Sushi, von Hand gerollt',
      text: [
        'Nigiri, Maki, Temaki und Inside-Out stehen auf der Karte, dazu gebackene Tempura Rolls und Sushi Bowls.',
        'Unsere eigenen Thien Long Rolls heißen Salmon on Fire, Rainbow oder White Tiger.',
      ],
      action: 'Sushi ansehen', alt: 'Sushi mit Lachs und Gurke wird auf der Bambusmatte gerollt',
    },
    story: {
      title: 'Unsere Geschichten',
      text: [
        'Thien Long Restaurant ist ein typisch asiatisches Restaurant, das im Herzen der Stadt Heidenheim an der Brenz liegt. Die Gründe, aus denen unsere Gäste das Restaurant lieben, sind prima Qualität der Speisen, ein toller kulinarischer Aufenthalt und perfekter Service.',
        'Daneben ist Thien Long Paradies ein passender Ort für jeden Anlass, zum Beispiel Geburtstagsparty, Vatertag, Muttertag oder Weihnachtsfeier. Mit Platz für ca. 70 Personen drinnen und ca. 50 Personen draußen sind wir immer bereit zum Servieren nach Ihren Wünschen.',
      ],
      action: 'Tisch reservieren', alt: 'Rote Sessel vor der Felsbar mit Flaschenregal und Orchidee',
    },
    feast: {
      title: 'Feiern',
      text: ['Ob Geburtstag, Familienfest oder Weihnachtsfeier: Wir planen gern mit Ihnen. Drinnen haben rund 70 Gäste Platz, draußen rund 50.'],
      action: 'Tisch reservieren', alt: 'Rote Sessel vor der Felsbar mit Flaschenregal und Orchidee',
    },
    team: {
      title: 'Ein eingespieltes Team',
      text: ['Küche, Sushi und Service: Diese Menschen erwarten Sie in der Olgastraße 5.'],
      action: 'Route planen', alt: 'Acht Mitarbeitende von Thien Long Paradies mit Daumen hoch vor dem Restaurant',
    },
    dishesTitle: 'Aus unserer Küche',
    dishes: [
      { title: 'Tempura Rolls', text: 'Panierte Rollen, in Stücke geschnitten, mit Unagi- und Cocktailsoße.' },
      { title: 'Gebratene Nudeln', text: 'Aus dem Wok, mit Gemüse und Huhn, Rind, Garnelen oder Ente.' },
      { title: 'Suppen', text: 'Von der Pekingsuppe bis zu Pho, Tom Yam und Tom Kha.' },
      { title: 'Rind und Gemüse', text: 'In Erdnusssoße, mit Bambus und Morcheln oder als Bo Xao Sa, extra scharf.' },
      { title: 'Mit Reis', text: 'Thai-Curry, Mangosoße oder süß-sauer, immer mit Gemüse und Reis.' },
      { title: 'Zum Mitnehmen', text: 'Online bestellen und im Restaurant abholen.' },
    ],
    lunchTitle: 'Mittagstisch', lunchNote: 'Bis 15:00 Uhr. Zu jedem Menü wählen Sie eine Vorspeise.', enlarge: 'vergrößern',
    cravingsTitle: 'Worauf haben Sie Lust?', from: 'ab',
    cravings: [
      'Der Reis liegt außen, darauf Sesam. Jede Rolle hat acht Stücke.',
      'Aus dem Wok, mit Huhn, Rind, Garnelen oder Ente.',
      'Mit Erdnuss-, Mango- oder Süß-Sauer-Soße.',
      'Mit Gemüse und Huhn, Rind, Garnelen oder Ente.',
      'Den Lachs schneiden wir von Hand.',
    ],
    menuPage: {
      title: 'Speisekarte', alt: 'Drei Schalen mit Ente, Rindfleisch, Reis und Salat auf dunklem Grund',
      intro: 'Vietnamesische und thailändische Gerichte aus Wok und Topf, von der Suppe bis zur knusprigen Ente, dazu die ganze Sushi-Karte. Mittags gibt es wechselnde Menüs mit Vorspeise.',
    },
    arrival: {
      title: 'So kommen Sie zu uns',
      text: [
        'Mit dem Auto führen die B 19 aus Richtung Aalen und Ulm und die B 466 aus Richtung Göppingen und Nördlingen nach Heidenheim. Von der A 7 nehmen Sie die Ausfahrt Heidenheim.',
        'Mit dem Zug fahren Sie auf der Brenzbahn zwischen Aalen und Ulm bis zum Bahnhof Heidenheim.',
      ],
      towns: 'Aus der Umgebung', note: 'Entfernung in Luftlinie. Ein Tipp auf den Ort öffnet die Route in Google Maps.',
    },
    blogPage: {
      title: 'Asiatisch essen in Heidenheim', german: '', read: 'Weiterlesen', more: 'Weitere Beiträge', visit: 'Besuchen Sie uns',
      intro: 'Welches Sushi passt zu wem, wann gibt es Mittagstisch, und was steckt in einer Pho? Hier schreiben wir über unsere Küche und das Restaurant in der Olgastraße.',
    },
    sushiPage: {
      title: 'Sushi in Heidenheim', alt: 'Sushi-Platten mit Inside-Out-Rollen und Maki auf einem dunklen Holztisch',
      intro: 'Nigiri, Maki, Sashimi und unsere eigenen Thien Long Rolls, von Hand gerollt. Im Restaurant oder zum Mitnehmen.',
      gallery: [
        { title: 'Sashimi', text: 'Den Lachs schneiden wir von Hand.', alt: 'Sushi-Koch schneidet ein Lachsfilet für Sashimi' },
        { title: 'Maki', text: 'Auf der Bambusmatte gerollt und in sechs Stücke geschnitten.', alt: 'Maki mit Lachs wird auf der Bambusmatte gerollt' },
        { title: 'Tempura Rolls', text: 'Panierte Rollen mit unserer Unagi-Soße.', alt: 'Panierte Sushi-Rolle mit Lachs wird in Stücke geschnitten' },
        { title: 'Inside-Out mit Avocado', text: 'Der Reis liegt außen, darauf Sesam. Jede Rolle hat acht Stücke.', alt: 'Inside-Out-Rollen mit Avocado und Sesam auf einer schwarzen Platte, dahinter Maki mit Lachs' },
        { title: 'Lachs und Avocado', text: 'Unsere Inside-Out-Rolle mit Sesam.', alt: 'Inside-Out-Rolle mit Lachs und Avocado zwischen zwei Essstäbchen' },
        { title: 'Sushi-Menüs', text: 'Mehrere Sorten zusammen, ausgewählt vom Sushi-Koch.', alt: 'Platten mit Inside-Out-Rollen und Maki auf einem dunklen Holztisch' },
      ],
      served: {
        title: 'Im Restaurant oder zum Mitnehmen', alt: 'Eine Sushi-Platte mit Lachs und Avocado wird an den Tisch getragen',
        text: 'Essen Sie Ihr Sushi bei uns in der Olgastraße 5 in Heidenheim, oder bestellen Sie online und holen Sie es ab.',
      },
    },
    reservePage: {
      title: 'Tisch reservieren', alt: 'Ein Mitarbeiter serviert drei Teller im Licht der geflochtenen Laternen',
      intro: 'Am schnellsten geht es am Telefon. Sie können uns auch eine Anfrage schicken: Ihr Tisch ist reserviert, sobald wir sie bestätigt haben.',
    },
    categories: 'Kategorien', germanNames: '', codes: 'Inhaltsstoffe', toSushi: 'Zur Sushi-Karte', toPhotos: 'Sushi-Fotos ansehen',
    reserveCall: 'Anrufen',
    form: {
      date: 'Datum', time: 'Uhrzeit', pickDate: 'Datum wählen', closed: 'Geschlossen', people: 'Personen', name: 'Name', phone: 'Telefon', note: 'Wünsche (freiwillig)',
      submit: 'Anfrage schreiben', hint: 'Ihre Angaben werden als E-Mail in Ihrem eigenen Mailprogramm vorbereitet. Sie schicken sie dort selbst ab.',
      sent: 'Die E-Mail ist vorbereitet. Bitte schicken Sie sie in Ihrem Mailprogramm ab. Es hat sich nichts geöffnet? Rufen Sie uns an:',
    },
    notFound: { title: 'Seite nicht gefunden', text: 'Diese Adresse gibt es bei uns nicht. Vielleicht finden Sie hier, was Sie suchen:' },
  },
  vi: {
    skip: 'Đến nội dung', home: 'Về trang chủ', navigation: 'Điều hướng chính', openMenu: 'Mở menu', closeMenu: 'Đóng menu', previous: 'Trước', next: 'Sau',
    order: 'Đặt món online', reserve: 'Đặt bàn', legal: 'Thông tin pháp lý', privacy: 'Bảo mật dữ liệu', cookies: 'Cài đặt cookie', directions: 'Chỉ đường', contact: 'Liên hệ', fax: 'Fax',
    nav: { home: 'Trang chủ', menu: 'Thực đơn', sushi: 'Sushi', blog: 'Blog' },
    closedNotice: 'Nghỉ lễ: quán đóng cửa ngày 24 và 25.12.2026, ngày 31.12.2026 và 01.01.2027. Những ngày này quán cũng không nhận đơn online.',
    heroAlt: 'Phòng ăn với đèn lồng đan, tre và vách đá',
    welcome: 'Chào mừng đến với nhà hàng Thien Long Paradies', slogan: 'Thiên đường ẩm thực châu Á tại Heidenheim',
    intro: [
      'Ngay giữa trung tâm Heidenheim an der Brenz, chúng tôi nấu món Việt, món Thái và cuộn sushi bằng tay.',
      'Quý khách ngồi dưới ánh đèn lồng đan, giữa tre và vách đá. Nhà hàng có khoảng 70 chỗ trong nhà và 50 chỗ ngoài trời.',
    ],
    hours: 'Giờ mở cửa', days: ['Thứ Hai đến Thứ Năm', 'Thứ Sáu', 'Thứ Bảy và Chủ Nhật'],
    welcomeAlt: 'Đĩa thịt thái lát ăn cùng cơm và salad',
    kitchen: {
      title: 'Món nóng từ bếp',
      text: [
        'Phở bò, bò xào sả của Việt Nam, Tom Yam và cà ri của Thái Lan. Bên cạnh đó là vịt giòn với sốt đậu phộng, sốt xoài hoặc sốt chua ngọt.',
        'Nhiều món có phiên bản chay, và các bé có thực đơn riêng.',
      ],
      action: 'Xem thực đơn', alt: 'Hai bát súp rắc rau thơm được bưng ra',
    },
    sushi: {
      title: 'Sushi cuộn bằng tay',
      text: [
        'Nigiri, maki, temaki, inside-out, cùng các loại cuộn chiên tempura và sushi bowl.',
        'Dòng Thien Long Rolls của riêng quán có Salmon on Fire, Rainbow và White Tiger.',
      ],
      action: 'Xem sushi của quán', alt: 'Đầu bếp cuộn sushi cá hồi, dưa leo trên mành tre',
    },
    story: {
      title: 'Câu chuyện của quán',
      text: [
        'Thien Long là nhà hàng châu Á nằm giữa trung tâm Heidenheim an der Brenz. Khách quý mến quán vì món ăn ngon, không gian đẹp và phục vụ chu đáo.',
        'Quán cũng hợp cho mọi dịp: sinh nhật, ngày của Cha, ngày của Mẹ hay tiệc Giáng sinh, với khoảng 70 chỗ trong nhà và 50 chỗ ngoài trời.',
      ],
      action: 'Đặt bàn', alt: 'Ghế đỏ trước quầy bar vách đá với kệ rượu và hoa lan',
    },
    feast: {
      title: 'Đặt tiệc',
      text: ['Sinh nhật, tiệc gia đình hay tiệc Giáng sinh: quán sẵn sàng sắp xếp cho cả nhóm. Trong nhà có khoảng 70 chỗ, ngoài trời khoảng 50 chỗ.'],
      action: 'Đặt bàn', alt: 'Ghế đỏ trước quầy bar vách đá với kệ rượu và hoa lan',
    },
    team: {
      title: 'Một đội ngũ ăn ý',
      text: ['Bếp, sushi và phục vụ: đây là những người sẽ đón Quý khách tại Olgastraße 5.'],
      action: 'Chỉ đường', alt: 'Tám nhân viên Thien Long Paradies giơ ngón cái trước cửa quán',
    },
    dishesTitle: 'Từ căn bếp của quán',
    dishes: [
      { title: 'Cuộn tempura', text: 'Sushi cuộn chiên xù, cắt khoanh, ăn với sốt unagi và sốt cocktail.' },
      { title: 'Mì xào', text: 'Xào chảo lửa với rau và gà, bò, tôm hoặc vịt.' },
      { title: 'Súp và phở', text: 'Từ súp Bắc Kinh đến phở, Tom Yam và Tom Kha.' },
      { title: 'Bò xào rau', text: 'Sốt đậu phộng, xào măng nấm, hoặc bò xào sả thật cay.' },
      { title: 'Món ăn với cơm', text: 'Cà ri Thái, sốt xoài hoặc chua ngọt, luôn có rau và cơm.' },
      { title: 'Món mang về', text: 'Đặt online rồi đến quán lấy.' },
    ],
    lunchTitle: 'Thực đơn trưa', lunchNote: 'Phục vụ đến 15:00. Mỗi suất được chọn một món khai vị.', enlarge: 'phóng to',
    cravingsTitle: 'Hôm nay ăn gì?', from: 'từ',
    cravings: [
      'Cơm cuộn bên ngoài, phủ mè. Mỗi cuộn tám miếng.',
      'Rang trên chảo lửa, với gà, bò, tôm hoặc vịt.',
      'Ăn với sốt đậu phộng, sốt xoài hoặc sốt chua ngọt.',
      'Xào rau củ với gà, bò, tôm hoặc vịt.',
      'Cá hồi được đầu bếp thái tay.',
    ],
    menuPage: {
      title: 'Thực đơn', alt: 'Ba đĩa vịt, bò, cơm và salad trên nền tối',
      intro: 'Món Việt và món Thái từ chảo và nồi, từ súp đến vịt giòn, kèm toàn bộ thực đơn sushi. Buổi trưa có thực đơn thay đổi kèm món khai vị.',
    },
    arrival: {
      title: 'Đường tới quán',
      text: [
        'Đi ô tô: B 19 từ hướng Aalen và Ulm, B 466 từ hướng Göppingen và Nördlingen đều dẫn vào Heidenheim. Từ A 7, quý khách ra ở lối Heidenheim.',
        'Đi tàu: tuyến Brenzbahn giữa Aalen và Ulm dừng ở ga Heidenheim.',
      ],
      towns: 'Từ các nơi quanh đây', note: 'Khoảng cách theo đường chim bay. Bấm vào tên để mở đường đi trên Google Maps.',
    },
    blogPage: {
      title: 'Ăn món Á ở Heidenheim', german: 'Các bài viết bằng tiếng Đức.', read: 'Đọc tiếp', more: 'Bài khác', visit: 'Ghé quán',
      intro: 'Loại sushi nào hợp với ai, bữa trưa phục vụ đến mấy giờ, trong bát phở có gì? Chúng tôi viết về bếp và quán ở Olgastraße.',
    },
    sushiPage: {
      title: 'Sushi tại Heidenheim', alt: 'Các khay sushi inside-out và maki trên bàn gỗ tối màu',
      intro: 'Nigiri, maki, sashimi và dòng Thien Long Rolls của riêng quán, cuộn bằng tay. Dùng tại quán hoặc mang về.',
      gallery: [
        { title: 'Sashimi', text: 'Cá hồi được cắt bằng tay.', alt: 'Đầu bếp sushi cắt phi lê cá hồi làm sashimi' },
        { title: 'Maki', text: 'Cuộn bằng mành tre, cắt thành sáu miếng.', alt: 'Cuộn maki cá hồi trên mành tre' },
        { title: 'Tempura Rolls', text: 'Cuộn chiên xù ăn với sốt unagi của quán.', alt: 'Cắt cuộn sushi chiên xù nhân cá hồi' },
        { title: 'Inside-out bơ', text: 'Cơm ở ngoài, rắc mè. Mỗi cuộn tám miếng.', alt: 'Các cuộn inside-out bơ và mè trên đĩa đen, phía sau là maki cá hồi' },
        { title: 'Cá hồi và bơ', text: 'Cuộn inside-out phủ mè.', alt: 'Miếng inside-out cá hồi và bơ trên đôi đũa' },
        { title: 'Set sushi', text: 'Nhiều loại trong một set do đầu bếp sushi chọn.', alt: 'Các đĩa inside-out và maki trên bàn gỗ tối màu' },
      ],
      served: {
        title: 'Dùng tại quán hoặc mang về', alt: 'Đĩa sushi cá hồi và bơ được bưng ra bàn',
        text: 'Mời Quý khách thưởng thức sushi tại Olgastraße 5, Heidenheim, hoặc đặt online rồi ghé lấy.',
      },
    },
    reservePage: {
      title: 'Đặt bàn', alt: 'Nhân viên bưng ba đĩa món ăn dưới ánh đèn lồng đan',
      intro: 'Nhanh nhất là gọi điện. Quý khách cũng có thể gửi yêu cầu: bàn được giữ khi quán đã xác nhận.',
    },
    categories: 'Danh mục', germanNames: 'Tên món ghi bằng tiếng Đức như trong thực đơn của quán.', codes: 'Thành phần', toSushi: 'Xem thực đơn sushi', toPhotos: 'Xem ảnh sushi',
    reserveCall: 'Gọi điện',
    form: {
      date: 'Ngày', time: 'Giờ', pickDate: 'Chọn ngày trước', closed: 'Quán nghỉ', people: 'Số người', name: 'Tên', phone: 'Điện thoại', note: 'Yêu cầu thêm (không bắt buộc)',
      submit: 'Soạn yêu cầu', hint: 'Thông tin được soạn sẵn thành email trong ứng dụng thư của Quý khách. Quý khách tự bấm gửi ở đó.',
      sent: 'Email đã soạn xong. Quý khách hãy bấm gửi trong ứng dụng thư. Nếu không có gì mở ra, hãy gọi cho quán:',
    },
    notFound: { title: 'Không tìm thấy trang', text: 'Địa chỉ này không tồn tại. Có thể Quý khách đang tìm:' },
  },
  en: {
    skip: 'Skip to content', home: 'Back to home', navigation: 'Main navigation', openMenu: 'Open menu', closeMenu: 'Close menu', previous: 'Previous', next: 'Next',
    order: 'Order online', reserve: 'Book a table', legal: 'Imprint', privacy: 'Privacy', cookies: 'Cookie settings', directions: 'Get directions', contact: 'Contact', fax: 'Fax',
    nav: { home: 'Home', menu: 'Menu', sushi: 'Sushi', blog: 'Blog' },
    closedNotice: 'Holidays: we are closed on 24 and 25 December 2026, on 31 December 2026 and on 1 January 2027. Online orders are not possible on these days either.',
    heroAlt: 'Dining room with woven lanterns, bamboo and rock walls',
    welcome: 'Welcome to Thien Long Paradies', slogan: 'A true paradise for food lovers',
    intro: [
      'In the middle of Heidenheim an der Brenz we cook Vietnamese and Thai dishes and roll sushi by hand.',
      'You sit under woven lanterns between bamboo and rock. We have around 70 seats indoors and 50 outdoors.',
    ],
    hours: 'Opening hours', days: ['Monday to Thursday', 'Friday', 'Saturday and Sunday'],
    welcomeAlt: 'Sliced meat with rice and salad in a ceramic bowl',
    kitchen: {
      title: 'From wok and pot',
      text: [
        'Pho Bo and Bo Xao Sa come from Vietnam, Tom Yam and curry from Thailand. There is crispy duck too, for example with peanut, mango or sweet and sour sauce.',
        'Many dishes are available vegetarian, and children have their own menu.',
      ],
      action: 'See the menu', alt: 'Two bowls of soup with herbs being served',
    },
    sushi: {
      title: 'Sushi, rolled by hand',
      text: [
        'Nigiri, maki, temaki and inside-out rolls, plus fried tempura rolls and sushi bowls.',
        'Our own Thien Long Rolls go by names like Salmon on Fire, Rainbow and White Tiger.',
      ],
      action: 'See our sushi', alt: 'Sushi with salmon and cucumber being rolled on a bamboo mat',
    },
    story: {
      title: 'Our story',
      text: [
        'Thien Long is an Asian restaurant in the heart of Heidenheim an der Brenz. Guests love it for the quality of the food, the atmosphere and the service.',
        'It also suits every occasion, such as birthdays, Father’s Day, Mother’s Day or Christmas parties, with room for about 70 guests indoors and 50 outdoors.',
      ],
      action: 'Book a table', alt: 'Red chairs in front of the rock bar with bottles and an orchid',
    },
    feast: {
      title: 'Celebrations',
      text: ['Birthday, family gathering or Christmas party: we are happy to plan it with you. There is room for about 70 guests indoors and 50 outdoors.'],
      action: 'Book a table', alt: 'Red chairs in front of the rock bar with bottles and an orchid',
    },
    team: {
      title: 'A well-practised team',
      text: ['Kitchen, sushi and service: these are the people who welcome you at Olgastraße 5.'],
      action: 'Get directions', alt: 'Eight team members of Thien Long Paradies giving a thumbs up in front of the restaurant',
    },
    dishesTitle: 'From our kitchen',
    dishes: [
      { title: 'Tempura rolls', text: 'Breaded rolls cut into pieces, with unagi and cocktail sauce.' },
      { title: 'Fried noodles', text: 'From the wok, with vegetables and chicken, beef, prawns or duck.' },
      { title: 'Soups', text: 'From Peking soup to Pho, Tom Yam and Tom Kha.' },
      { title: 'Beef and vegetables', text: 'In peanut sauce, with bamboo and mushrooms, or as Bo Xao Sa, extra hot.' },
      { title: 'With rice', text: 'Thai curry, mango sauce or sweet and sour, always with vegetables and rice.' },
      { title: 'Takeaway', text: 'Order online and pick up at the restaurant.' },
    ],
    lunchTitle: 'Lunch', lunchNote: 'Until 3:00 pm. Every set comes with a starter of your choice.', enlarge: 'enlarge',
    cravingsTitle: 'What are you in the mood for?', from: 'from',
    cravings: [
      'Rice on the outside, topped with sesame. Eight pieces per roll.',
      'From the wok, with chicken, beef, prawns or duck.',
      'With peanut, mango or sweet and sour sauce.',
      'With vegetables and chicken, beef, prawns or duck.',
      'We slice the salmon by hand.',
    ],
    menuPage: {
      title: 'Menu', alt: 'Three bowls with duck, beef, rice and salad on a dark surface',
      intro: 'Vietnamese and Thai dishes from wok and pot, from soup to crispy duck, plus the full sushi menu. At lunchtime there are changing set menus with a starter.',
    },
    arrival: {
      title: 'How to find us',
      text: [
        'By car, the B 19 from Aalen and Ulm and the B 466 from Göppingen and Nördlingen lead to Heidenheim. On the A 7, take the Heidenheim exit.',
        'By train, take the Brenzbahn line between Aalen and Ulm to Heidenheim station.',
      ],
      towns: 'From nearby towns', note: 'Distances as the crow flies. Tap a town to open the route in Google Maps.',
    },
    blogPage: {
      title: 'Asian food in Heidenheim', german: 'The articles are in German.', read: 'Read more', more: 'More articles', visit: 'Visit us',
      intro: 'Which sushi suits whom, when is lunch served, and what is in a pho? Here we write about our kitchen and the restaurant in Olgastraße.',
    },
    sushiPage: {
      title: 'Sushi in Heidenheim', alt: 'Sushi platters with inside-out rolls and maki on a dark wooden table',
      intro: 'Nigiri, maki, sashimi and our own Thien Long Rolls, rolled by hand. At the restaurant or to take away.',
      gallery: [
        { title: 'Sashimi', text: 'We cut the salmon by hand.', alt: 'Sushi chef cutting a salmon fillet for sashimi' },
        { title: 'Maki', text: 'Rolled on a bamboo mat and cut into six pieces.', alt: 'Salmon maki being rolled on a bamboo mat' },
        { title: 'Tempura rolls', text: 'Breaded rolls with our unagi sauce.', alt: 'A breaded salmon roll being cut into pieces' },
        { title: 'Inside-out with avocado', text: 'Rice on the outside, topped with sesame. Eight pieces per roll.', alt: 'Inside-out rolls with avocado and sesame on a black plate, salmon maki behind' },
        { title: 'Salmon and avocado', text: 'Our inside-out roll with sesame.', alt: 'Inside-out roll with salmon and avocado held by chopsticks' },
        { title: 'Sushi sets', text: 'Several kinds together, chosen by the sushi chef.', alt: 'Plates of inside-out rolls and maki on a dark wooden table' },
      ],
      served: {
        title: 'At the restaurant or to take away', alt: 'A plate of salmon and avocado sushi being carried to the table',
        text: 'Enjoy your sushi with us at Olgastraße 5 in Heidenheim, or order online and pick it up.',
      },
    },
    reservePage: {
      title: 'Book a table', alt: 'A waiter carrying three plates in the light of woven lanterns',
      intro: 'The quickest way is to call us. You can also send a request: your table is booked once we have confirmed it.',
    },
    categories: 'Categories', germanNames: 'Dishes are listed in German, as on our printed menu.', codes: 'Ingredients', toSushi: 'See the sushi menu', toPhotos: 'See sushi photos',
    reserveCall: 'Call us',
    form: {
      date: 'Date', time: 'Time', pickDate: 'Pick a date first', closed: 'Closed', people: 'Guests', name: 'Name', phone: 'Phone', note: 'Requests (optional)',
      submit: 'Write request', hint: 'Your details are prepared as an email in your own mail app. You send it from there.',
      sent: 'The email is ready. Please send it from your mail app. Nothing opened? Give us a call:',
    },
    notFound: { title: 'Page not found', text: 'This address does not exist. Maybe you are looking for:' },
  },
};
