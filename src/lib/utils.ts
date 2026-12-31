import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** YYYY-MM-DD on this phone's clock. toISOString() gives the UTC date, which is still yesterday before 5:30 am in India. */
export function localDateString(value: Date | number = new Date()): string {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** A typed amount or quantity as a number. "1,500" and "₹1500" are 1500; anything unreadable is 0. */
export function parseAmount(text: string): number {
  const value = Number(text.replace(/[₹,\s]/g, ''));
  return Number.isFinite(value) ? value : 0;
}

/** 123456 paise as ₹1,234.56 */
export const formatPaise = (paise: number): string =>
  `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
