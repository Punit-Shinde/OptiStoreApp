import { ALL_INDIAN_GST_SLABS } from '../../lib/taxEngine';

export type InventorySegment = 'all' | 'low' | 'raw' | 'assemblies';

export const TAX_SLABS = ALL_INDIAN_GST_SLABS.map(({ rate }) => `${rate}%`);

/** The rate a product was saved with, in basis points, as "18%" */
export const slabOf = (igstRate = 1800): string => `${igstRate / 100}%`;

export function ratesOf(slab: string) {
  const igstRate = Math.round(parseFloat(slab) * 100);
  return { cgstRate: igstRate / 2, sgstRate: igstRate / 2, igstRate };
}

export const UNIT_OPTIONS = ['PCS', 'KG', 'LTR', 'MTR', 'BOX', 'SET'] as const;
