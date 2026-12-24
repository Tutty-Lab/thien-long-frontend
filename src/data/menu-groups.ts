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

const groupIds = new Map(menuGroups.flatMap(group => group.categories.map(category => [category, group.id] as const)));

/** The macro-group id a fine category belongs to. A category outside these groups, as other shops have them, is a group of its own. */
export const groupOf = (category: string): string => groupIds.get(category) ?? category;
export const isMacroGroup = (id: string): boolean => menuGroups.some(group => group.id === id);

/** Each category once, in the order the shop has given its menu. Those of one macro group stay together, where the first of them is. */
export function inMenuOrder(categories: Iterable<string>): string[] {
  const groups = new Map<string, string[]>();
  for (const category of new Set(categories)) {
    const group = groups.get(groupOf(category));
    if (group) group.push(category);
    else groups.set(groupOf(category), [category]);
  }
  return [...groups.values()].flat();
}

/** Localized label for a macro-group id. */
export const groupLabel = (id: string, language: string): string => {
  const label = menuGroups.find(group => group.id === id)?.label;
  return label?.[language as 'de' | 'vi' | 'en'] || label?.de || id;
};
