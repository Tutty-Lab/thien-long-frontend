// Dates and times as a guest reads them. The shops are in Germany, so every time is German time, wherever the phone is.
export type Lang = 'de' | 'vi' | 'en';

const ZONE = 'Europe/Berlin';
const LOCALE: Record<Lang, string> = {de: 'de-DE', vi: 'vi-VN', en: 'en-GB'};
const NEAR: Record<Lang, [string, string]> = {de: ['Heute', 'Morgen'], vi: ['Hôm nay', 'Ngày mai'], en: ['Today', 'Tomorrow']};

export const langOf = (language: string | undefined): Lang => {
  const code = (language ?? '').slice(0, 2);
  return code === 'vi' || code === 'en' ? code : 'de';
};
export const berlinDate = (at: Date) => at.toLocaleDateString('sv-SE', {timeZone: ZONE});

/** "18:40", with " Uhr" in German. */
export const clockTime = (at: string | Date, lang: Lang) =>
  new Date(at).toLocaleTimeString('de-DE', {timeZone: ZONE, hour: '2-digit', minute: '2-digit'}) + (lang === 'de' ? ' Uhr' : '');

/** "Heute", "Morgen" or "Sa., 26. Dez." for a day written as YYYY-MM-DD. */
export function dayLabel(date: string, lang: Lang, now = new Date()): string {
  const today = berlinDate(now);
  if (date === today) return NEAR[lang][0];
  if (date === new Date(Date.parse(today) + 86_400_000).toISOString().slice(0, 10)) return NEAR[lang][1];
  return new Date(date).toLocaleDateString(LOCALE[lang], {timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short'});
}

/** "18:40" today, "Morgen, 11:00" or "Sa., 26. Dez., 11:00" on another day; only the day when no time is known. */
export function moment(at: string | Date, lang: Lang, now = new Date()): string {
  const date = berlinDate(new Date(at));
  if (date === berlinDate(now)) return clockTime(at, lang);
  const day = dayLabel(date, lang, now), time = clockTime(at, lang);
  // Midnight means the shop gave no hours for that day, only the day itself.
  return time.startsWith('00:00') ? day : day + ', ' + time;
}
