// Display-only grouping for the order page: the many fine menu categories are
// clustered into a few macro groups (drinks under "Getränke", etc.). The menu
// data itself is unchanged — each item keeps its original `category`.

export type MenuGroup = { id: string; label: { de: string; vi: string; en: string }; categories: string[] };

export const menuGroups: MenuGroup[] = [
  {
    id: 'vorspeisen',
    label: { de: 'Vorspeisen & Suppen', vi: 'Khai vị & Súp', en: 'Starters & Soups' },
    categories: ['Vorspeisen', 'Große Vorspeisen (für 2 Personen)', 'Thailändische Suppen'],
  },
  {
    id: 'hauptgerichte',
    label: { de: 'Hauptgerichte', vi: 'Món chính', en: 'Main Dishes' },
    categories: [
      'Hühnerfleisch Gerichte', 'Rindfleisch Gerichte', 'Knusprige Ente', 'Meeresfrüchte',
      'Mangosoße-Gerichte', 'Vegetarische Gerichte', 'Vietnamesische Gerichte',
      'Thailändische Gerichte', 'Nudel / Reis Gerichte', 'Menüs ab 2 Personen (inkl. Reis)',
    ],
  },
  {
    id: 'sushi',
    label: { de: 'Sushi', vi: 'Sushi', en: 'Sushi' },
    categories: [
      'Sashimi', 'Nigiri (je 2 Stk.)', 'Maki (aufgeschnitten in 6 Stk.)',
      'Inside-Out-Maki (aufgeschnitten in 8 Stk.)', 'Gegrillte I.O-Maki (8 Stk.)', 'Futo Roll',
      'Temaki', 'Sommerrolle Roll (Maki gerollt mit Reispapier, 8 Stk.)', 'Thien Long Rolls (8 Stk.)',
      'Tempura Big Roll / Panierte Roll', 'Tempura Maki (6 Stk., panierte Rolls mit Spezial-Unagi-Soße)',
      'Supreme Roll', 'Sushi Bowl', 'Sushi Menü (Platten)', 'Special-Menü (des Sushi-Kochs)',
      'Sandwiches (jew. 4 Stk.)',
    ],
  },
  {
    id: 'getraenke',
    label: { de: 'Getränke', vi: 'Đồ uống', en: 'Drinks' },
    categories: [
      'Alkoholfreie Getränke', 'Erfrischende Limonade', 'Säfte', 'Tee', 'Kaffee', 'Biere',
      'Weine & Spirituosen', 'Homemade Alcoholic (Cocktails)',
    ],
  },
  {
    id: 'desserts',
    label: { de: 'Desserts', vi: 'Tráng miệng', en: 'Desserts' },
    categories: ['Desserts'],
  },
];

const OTHERS = 'sonstiges';

const groupIndex = new Map<string, number>();
const orderKey = new Map<string, number>();
menuGroups.forEach((group, gi) =>
  group.categories.forEach((category, ci) => {
    groupIndex.set(category, gi);
    orderKey.set(category, gi * 100 + ci);
  }),
);

/** The macro-group id a fine category belongs to (OTHERS if unmapped, e.g. a new category). */
export const groupOf = (category: string): string =>
  groupIndex.has(category) ? menuGroups[groupIndex.get(category)!].id : OTHERS;

/** Sort key that keeps a group's categories contiguous and in the declared order. */
export const categorySortKey = (category: string): number => orderKey.get(category) ?? 99999;

/** Localized label for a macro-group id. Unknown ids (e.g. OTHERS) fall back to a generic label. */
export const groupLabel = (id: string, language: string): string => {
  const group = menuGroups.find(g => g.id === id);
  if (group) return group.label[language as 'de' | 'vi' | 'en'] || group.label.de;
  return language === 'vi' ? 'Khác' : language === 'en' ? 'More' : 'Sonstiges';
};
