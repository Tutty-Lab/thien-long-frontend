export function localDateTime(iso: string | null) {
  return iso
    ? new Date(iso).toLocaleString('sv-SE', { timeZone: 'Europe/Berlin' }).slice(0, 16).replace(' ', 'T')
    : '';
}
export function utcDateTime(local: string) {
  if (!local) return null;
  for (const offset of ['+02:00', '+01:00']) {
    const date = new Date(local + offset);
    if (Number.isFinite(+date) && localDateTime(date.toISOString()) === local) return date.toISOString();
  }
  return null;
}
