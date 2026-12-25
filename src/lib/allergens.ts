// What a shop states about a dish, in words: allergens, additives and marks such as "vegan".
// Only the shop can say this; nothing here is ever guessed from a name or a description.
import type {additiveCodes, allergenCodes, markCodes} from '../domain/admin-contracts';
import type {Lang} from './guest-time';

type Words = Record<Lang, string>;
type Allergen = (typeof allergenCodes)[number];

// Cereals and nuts have to be named one by one.
export const CEREALS = {
  wheat: {de: 'Weizen', vi: 'lúa mì', en: 'wheat'},
  spelt: {de: 'Dinkelweizen', vi: 'lúa mì spelt', en: 'spelt wheat'},
  rye: {de: 'Roggen', vi: 'lúa mạch đen', en: 'rye'},
  barley: {de: 'Gerste', vi: 'đại mạch', en: 'barley'},
  oats: {de: 'Hafer', vi: 'yến mạch', en: 'oats'},
} satisfies Partial<Record<Allergen, Words>>;
export const NUTS = {
  cashews: {de: 'Cashewkerne', vi: 'hạt điều', en: 'cashews'},
  almonds: {de: 'Mandeln', vi: 'hạnh nhân', en: 'almonds'},
  walnuts: {de: 'Walnüsse', vi: 'óc chó', en: 'walnuts'},
  hazelnuts: {de: 'Haselnüsse', vi: 'hạt phỉ', en: 'hazelnuts'},
  pistachios: {de: 'Pistazien', vi: 'hạt dẻ cười', en: 'pistachios'},
  macadamia: {de: 'Macadamianüsse', vi: 'mắc ca', en: 'macadamia nuts'},
  pecans: {de: 'Pekannüsse', vi: 'hồ đào', en: 'pecans'},
  brazil: {de: 'Paranüsse', vi: 'hạt Brazil', en: 'Brazil nuts'},
} satisfies Partial<Record<Allergen, Words>>;
export const ALLERGENS: Record<Exclude<Allergen, keyof typeof CEREALS | keyof typeof NUTS>, Words> = {
  soy: {de: 'Soja', vi: 'đậu nành', en: 'soya'},
  fish: {de: 'Fisch', vi: 'cá', en: 'fish'},
  crustaceans: {de: 'Krebstiere', vi: 'tôm cua', en: 'crustaceans'},
  molluscs: {de: 'Weichtiere', vi: 'mực sò ốc', en: 'molluscs'},
  eggs: {de: 'Eier', vi: 'trứng', en: 'eggs'},
  milk: {de: 'Milch', vi: 'sữa', en: 'milk'},
  peanuts: {de: 'Erdnüsse', vi: 'đậu phộng', en: 'peanuts'},
  sesame: {de: 'Sesam', vi: 'mè', en: 'sesame'},
  celery: {de: 'Sellerie', vi: 'cần tây', en: 'celery'},
  mustard: {de: 'Senf', vi: 'mù tạt', en: 'mustard'},
  sulphites: {de: 'Schwefeldioxid und Sulfite', vi: 'sulfit', en: 'sulphites'},
  lupin: {de: 'Lupinen', vi: 'đậu lupin', en: 'lupin'},
};
// The German words are the ones the law prescribes for menus.
export const ADDITIVES: Record<(typeof additiveCodes)[number], Words> = {
  enhancer: {de: 'mit Geschmacksverstärker', vi: 'chất điều vị (bột ngọt)', en: 'flavour enhancer'},
  colour: {de: 'mit Farbstoff', vi: 'phẩm màu', en: 'colouring'},
  preservative: {de: 'mit Konservierungsstoff', vi: 'chất bảo quản', en: 'preservative'},
  antioxidant: {de: 'mit Antioxidationsmittel', vi: 'chất chống oxy hoá', en: 'antioxidant'},
  sweetener: {de: 'mit Süßungsmittel', vi: 'chất tạo ngọt', en: 'sweetener'},
  phenylalanine: {de: 'enthält eine Phenylalaninquelle', vi: 'nguồn phenylalanin (aspartam)', en: 'source of phenylalanine'},
  caffeine: {de: 'koffeinhaltig', vi: 'caffein', en: 'caffeine'},
  quinine: {de: 'chininhaltig', vi: 'quinin', en: 'quinine'},
  phosphate: {de: 'mit Phosphat', vi: 'phosphat', en: 'phosphate'},
  nitrite: {de: 'mit Nitritpökelsalz', vi: 'muối nitrit', en: 'nitrite curing salt'},
  nitrate: {de: 'mit Nitrat', vi: 'nitrat', en: 'nitrate'},
  blackened: {de: 'geschwärzt', vi: 'ô liu nhuộm đen', en: 'blackened'},
  waxed: {de: 'gewachst', vi: 'vỏ phủ sáp', en: 'waxed'},
  laxative: {de: 'kann bei übermäßigem Verzehr abführend wirken', vi: 'dùng nhiều dễ đi ngoài', en: 'may have a laxative effect if eaten in excess'},
};
export const MARKS: Record<(typeof markCodes)[number], Words> = {
  vegetarian: {de: 'Vegetarisch', vi: 'Món chay', en: 'Vegetarian'},
  vegan: {de: 'Vegan', vi: 'Thuần chay', en: 'Vegan'},
  halal: {de: 'Halal', vi: 'Halal', en: 'Halal'},
};
const NUT: Words = {de: 'Nüsse', vi: 'hạt', en: 'nuts'};
const KNOWN = {...CEREALS, ...NUTS, ...ALLERGENS, ...ADDITIVES};

const named = (words: Record<string, Words>, codes: readonly string[], lang: Lang) =>
  Object.keys(words).filter(code => codes.includes(code)).map(code => words[code][lang]);

/** "Gluten (Weizen), Soja, Nüsse (Mandeln)" */
export function allergenText(codes: readonly string[], lang: Lang) {
  const cereals = named(CEREALS, codes, lang), nuts = named(NUTS, codes, lang);
  return [
    ...(cereals.length ? [`${lang === 'vi' ? 'gluten' : 'Gluten'} (${cereals.join(', ')})`] : []),
    ...named(ALLERGENS, codes, lang),
    ...(nuts.length ? [`${NUT[lang]} (${nuts.join(', ')})`] : []),
    // A page that has been open for days may not know a newer word: an odd one is better than none.
    ...codes.filter(code => !(code in KNOWN)),
  ].join(', ');
}
export const additiveText = (codes: readonly string[], lang: Lang) => named(ADDITIVES, codes, lang).join(', ');

/** A vegan dish is vegetarian anyway, so only the stronger word is shown. */
export const markText = (marks: readonly string[], lang: Lang) =>
  named(MARKS, marks.includes('vegan') ? marks.filter(mark => mark !== 'vegetarian') : marks, lang);
/** All the words a guest may type to find a marked dish. */
export const markSearch = (marks: readonly string[]) =>
  (['de', 'vi', 'en'] as const).flatMap(lang => named(MARKS, marks.includes('vegan') ? [...marks, 'vegetarian'] : marks, lang)).join(' ');

export const FACTS: Record<Lang, {allergens: string; additives: string; none: string; unknown: string; source: string; hint: string}> = {
  de: {
    allergens: 'Allergene', additives: 'Zusatzstoffe', none: 'keine, laut Restaurant',
    unknown: 'Zu Allergenen und Zusatzstoffen gibt es für dieses Gericht noch keine Angaben. Bei einer Allergie bitte vor der Bestellung nachfragen',
    source: 'Angaben vom Restaurant. Bei einer Allergie bitte zusätzlich nachfragen',
    hint: 'Allergene und Zusatzstoffe stehen bei jedem Gericht: einfach antippen.',
  },
  vi: {
    allergens: 'Chất gây dị ứng', additives: 'Phụ gia', none: 'không có, theo quán',
    unknown: 'Quán chưa khai chất gây dị ứng và phụ gia của món này. Nếu bị dị ứng, bạn hãy hỏi quán trước khi đặt',
    source: 'Thông tin do quán khai. Nếu bị dị ứng, bạn hãy hỏi thêm quán',
    hint: 'Chất gây dị ứng và phụ gia có ghi ở từng món: bạn chạm vào món để xem.',
  },
  en: {
    allergens: 'Allergens', additives: 'Additives', none: 'none, according to the restaurant',
    unknown: 'The restaurant has not stated allergens and additives for this dish yet. If you have an allergy, please ask before you order',
    source: 'Stated by the restaurant. If you have an allergy, please ask as well',
    hint: 'Allergens and additives are listed with every dish: just tap it.',
  },
};
