/** What the ordering page accepts behind `?tisch=`. */
const NAME = /^[A-Za-z0-9][A-Za-z0-9-]{0,15}$/;
export const MOST_TABLES = 200;

/** Every table in a line like "1-12, A1-A4, T1", and the parts nobody can make sense of. */
export function tablesOf(text: string): { tables: string[]; wrong: string[] } {
  const tables = new Set<string>();
  const wrong: string[] = [];
  for (const part of text.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean)) {
    const [, before, from, again, to] = /^([A-Za-z]*)(\d{1,4})\s*[-–]\s*([A-Za-z]*)(\d{1,4})$/.exec(part) ?? [];
    if (from) {
      const count = +to - +from;
      if (count < 0 || count >= MOST_TABLES || (again && again.toUpperCase() !== before.toUpperCase())) wrong.push(part);
      else for (let n = +from; n <= +to; n++) tables.add(before + n);
    } else if (NAME.test(part.replace(/\s+/g, '-'))) tables.add(part.replace(/\s+/g, '-'));
    else wrong.push(part);
  }
  return { tables: [...tables], wrong };
}
