import { localDateString } from './utils';

/** Reads DD/MM/YYYY, DD-MM-YY or DD.MM.YYYY into YYYY-MM-DD. Gives '' when it is not a real date. */
export function parseDate(text: string): string {
  const m = text.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (!m) return '';
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day ? localDateString(d) : '';
}

/** YYYY-MM-DD as DD/MM/YYYY */
export const showDate = (iso: string): string => iso.split('-').reverse().join('/');

/** YYYY-MM-DD as a time on that day: now when it is today, otherwise noon. */
export function timeOnDate(iso: string): number {
  if (iso === localDateString()) return Date.now();
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12).getTime();
}
