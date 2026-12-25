import { dayOf } from '../admin-data';
import { tenant } from './tenant';

// A cell that starts like a formula would run in Excel, and guests type their own names and notes.
const cell = (value: unknown) => '"' + (/^\s*[=+@-]/.test(String(value)) ? "'" : '') + String(value).replaceAll('"', '""') + '"';
export const csv = (rows: unknown[][]) => '\ufeff' + rows.map((row) => row.map(cell).join(';')).join('\r\n');

/** Hands the rows to the owner as a file that Excel opens with a double click, e.g. "pho-viet-khach-2026-12-25.csv". */
export function downloadCsv(name: string, rows: unknown[][]) {
  const url = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = [tenant, name, dayOf(Date.now())].filter(Boolean).join('-') + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
