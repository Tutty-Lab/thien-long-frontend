const channel = (value: number) => (value /= 255) <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
export const isAccent = (hex: string) => /^#[\da-f]{6}$/i.test(hex);
/** The shop's colour, darkened as far as white text on it needs to stay readable (WCAG AA). */
export function readableAccent(hex: string): string {
  let rgb = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
  const contrast = () => 1.05 / (0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]) + 0.05);
  while (contrast() < 4.5) rgb = rgb.map(value => Math.floor(value * 0.94));
  return '#' + rgb.map(value => value.toString(16).padStart(2, '0')).join('');
}
