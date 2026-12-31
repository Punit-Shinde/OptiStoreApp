export type InventorySegment = 'all' | 'low' | 'raw' | 'assemblies';

export const TAX_SLABS = ['0%', '5%', '12%', '18%', '28%'] as const;

export type TaxSlab = (typeof TAX_SLABS)[number];

export const UNIT_OPTIONS = ['PCS', 'KG', 'LTR', 'MTR', 'BOX', 'SET'] as const;
