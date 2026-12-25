// How a dish is written on the ordering page: language, photo, spice level.
import {langOf, type Lang} from './guest-time';
import {translateMenuText} from './menu-translations';
import type {PublicMenuItem} from './menu';

export const money = (euros: number) => euros.toLocaleString('de-DE', {style: 'currency', currency: 'EUR'});

export const localize = (item: PublicMenuItem, key: 'name' | 'description', language: string) =>
  item.i18n?.[key]?.[language] || translateMenuText(item[key], language);

export const hasPhoto = (item: PublicMenuItem) => !!item.image && !item.image.includes('logo_thien_long');

// Spice level 0–3. Prefer a restaurant-set `spice` field; without one, detect "scharf" in the (German) description.
const SPICE: Record<1 | 2 | 3, Record<Lang, string>> = {
  1: {de: 'Leicht scharf', vi: 'Hơi cay', en: 'Mild'},
  2: {de: 'Scharf', vi: 'Cay', en: 'Spicy'},
  3: {de: 'Sehr scharf', vi: 'Rất cay', en: 'Very spicy'},
};
export const HEAT_NOTE: Record<Lang, string> = {
  de: 'Schärfegrad vom Restaurant angegeben: 🌶️ leicht · 🌶️🌶️ scharf · 🌶️🌶️🌶️ sehr scharf.',
  vi: 'Độ cay do nhà hàng đặt: 🌶️ hơi cay · 🌶️🌶️ cay · 🌶️🌶️🌶️ rất cay.',
  en: 'Spice level set by the restaurant: 🌶️ mild · 🌶️🌶️ spicy · 🌶️🌶️🌶️ very spicy.',
};
export const spiceLabel = (level: number, language: string) => SPICE[Math.min(Math.max(level, 1), 3) as 1 | 2 | 3][langOf(language)];
export function spiceOf(item: PublicMenuItem): number {
  if (item.spice > 0) return Math.min(Math.round(item.spice), 3);
  const text = (item.description + ' ' + (item.i18n?.description?.de ?? '')).toLowerCase();
  if (/extra scharf|sehr scharf/.test(text)) return 3;
  if (/leicht scharf|etwas scharf/.test(text)) return 1;
  if (/scharf/.test(text)) return 2;
  if (/pikant/.test(text)) return 1;
  return 0;
}
