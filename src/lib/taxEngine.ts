export interface IndianState {
  code: string;
  name: string;
}

export const INDIAN_STATES: IndianState[] = [
  { code: '01', name: 'Jammu & Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '26', name: 'Dadra & Nagar Haveli and Daman & Diu' },
  { code: '27', name: 'Maharashtra' },
  { code: '28', name: 'Andhra Pradesh (Old)' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '31', name: 'Lakshadweep' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '34', name: 'Puducherry' },
  { code: '35', name: 'Andaman & Nicobar Islands' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' },
  { code: '38', name: 'Ladakh' },
  { code: '97', name: 'Other Territory' },
];

/** The state code inside a GSTIN, or '' when the GSTIN is not in the right format */
export function getGstinState(gstin: string): string {
  const clean = gstin.trim().toUpperCase();
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(clean)) return '';
  const code = clean.slice(0, 2);
  return INDIAN_STATES.some((state) => state.code === code) ? code : '';
}

/** Only a store with a GSTIN may charge GST */
export const chargesGst = (profile: { gstin?: string }): boolean => Boolean(profile.gstin?.trim());

/** The GST rates to bill a product at, in basis points */
export function getBillRates(
  product: { cgstRate?: number; sgstRate?: number; igstRate?: number } | undefined,
  profile: { gstin?: string },
) {
  if (!chargesGst(profile)) return { cgstRate: 0, sgstRate: 0, igstRate: 0 };
  return {
    cgstRate: product?.cgstRate ?? 900,
    sgstRate: product?.sgstRate ?? 900,
    igstRate: product?.igstRate ?? 1800,
  };
}

/** The store's GSTIN on the day of the bill. Only very old bills did not save it. */
export const getBillGstin = (bill: { sellerGstin?: string }, profile: { gstin?: string }): string =>
  bill.sellerGstin ?? profile.gstin ?? '';

/** A bill without GST from a store without a GSTIN must not be called a tax invoice */
export const isTaxInvoice = (bill: { sellerGstin?: string; tax: number }, profile: { gstin?: string }): boolean =>
  bill.tax > 0 || Boolean(getBillGstin(bill, profile));

/** "7" and " 07" are both Delhi */
export const cleanStateCode = (code: string): string => (code.trim() ? code.trim().padStart(2, '0') : '');

export interface GSTCalculationParams {
  taxableAmount: number;
  rate: number;
  sellerStateCode?: string;
  buyerStateCode?: string;
}

export interface TaxSplit {
  taxableAmount: number;
  rate: number;
  isInterState: boolean;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
  totalTax: number;
  totalWithTax: number;
}

export function getStateName(code?: string): string {
  if (!code) return 'Not Specified';
  const match = INDIAN_STATES.find((s) => s.code === code.trim());
  return match ? `${match.code} - ${match.name}` : code;
}

export function calculateGST({
  taxableAmount,
  rate = 18,
  sellerStateCode = '27',
  buyerStateCode = '27',
}: GSTCalculationParams): TaxSplit {
  const safeTaxable = Math.max(0, taxableAmount);
  const totalTax = (safeTaxable * rate) / 100;

  const isInterState = Boolean(sellerStateCode && buyerStateCode && sellerStateCode.trim() !== buyerStateCode.trim());

  if (isInterState) {
    return {
      taxableAmount: safeTaxable,
      rate,
      isInterState: true,
      cgstRate: 0,
      cgstAmount: 0,
      sgstRate: 0,
      sgstAmount: 0,
      igstRate: rate,
      igstAmount: totalTax,
      totalTax,
      totalWithTax: safeTaxable + totalTax,
    };
  }

  const halfRate = rate / 2;
  const halfAmount = totalTax / 2;

  return {
    taxableAmount: safeTaxable,
    rate,
    isInterState: false,
    cgstRate: halfRate,
    cgstAmount: halfAmount,
    sgstRate: halfRate,
    sgstAmount: halfAmount,
    igstRate: 0,
    igstAmount: 0,
    totalTax,
    totalWithTax: safeTaxable + totalTax,
  };
}

export interface GSTSlab {
  rate: number;
  label: string;
  category: string;
  description: string;
  examples: string[];
  isSpecialConcession?: boolean;
}

export const ALL_INDIAN_GST_SLABS: GSTSlab[] = [
  {
    rate: 0,
    label: '0% (Nil / Exempted)',
    category: 'Essential Food, Agri & Exempt Goods',
    description: 'Fresh agricultural produce, grains, unbranded dairy, books, healthcare & education services',
    examples: ['Grains', 'Fresh Vegetables', 'Milk & Eggs', 'Salt', 'Handlooms', 'Books'],
  },
  {
    rate: 0.25,
    label: '0.25% (Special Concession)',
    category: 'Rough Diamonds & Precious Stones',
    description: 'Special concession rate for uncut & unworked diamonds and precious/semi-precious stones',
    examples: ['Rough Diamonds', 'Precious Gemstones', 'Industrial Uncut Stones'],
    isSpecialConcession: true,
  },
  {
    rate: 3,
    label: '3% (Precious Metals & Bullion)',
    category: 'Gold, Silver, Platinum & Jewellery',
    description: 'Special bullion & finished gold/silver jewellery tax slab',
    examples: ['Gold Ornaments', 'Silver Bars', 'Platinum Jewellery', 'Imitation Jewellery'],
    isSpecialConcession: true,
  },
  {
    rate: 5,
    label: '5% (Essential & Lower Slab)',
    category: 'Household Essentials, Food & Medicines',
    description: 'Packaged edible staples, medicines, tea/coffee, economy transport, footwear under ₹1,000',
    examples: ['Edible Oil', 'Sugar & Tea', 'Medicines', 'Footwear (<₹1k)', 'Apparel (<₹1k)'],
  },
  {
    rate: 12,
    label: '12% (Standard Lower Tier)',
    category: 'Processed Food, Garments & Hardware',
    description: 'Processed food items, garments > ₹1,000, dairy products, business air tickets, diagnostic equipment',
    examples: ['Butter & Cheese', 'Garments (>₹1k)', 'Fruit Juices', 'Ayurvedic Medicines', 'Diagnostic Kits'],
  },
  {
    rate: 18,
    label: '18% (Standard Main Slab)',
    category: 'Auto Spares, Consumer Goods & Services',
    description: 'Two-wheeler seat covers, auto accessories, IT & telecom, consumer electronics, AC restaurants',
    examples: ['Auto Accessories', 'Seat Covers & Bags', 'Electronics', 'IT Services', 'Restaurants (AC)'],
  },
  {
    rate: 28,
    label: '28% (Luxury & Heavy Spares)',
    category: 'Luxury Automobiles, Appliances & White Goods',
    description: 'High-end motor vehicles, heavy bikes (>350cc), air conditioners, refrigerators, dishwashers',
    examples: ['Luxury Bikes (>350cc)', 'AC & Refrigerators', 'Automobiles', 'Heavy Commercial Spares'],
  },
  {
    rate: 40,
    label: '40% (Sin / Demerit Goods)',
    category: 'Demerit / Sin Goods (GST 2.0 Reform)',
    description: 'High-bracket sin items, carbonated drinks with fruit juice, high-end tobacco, online gaming',
    examples: ['Sin Goods', 'Carbonated Fruit Drinks', 'Tobacco Products', 'High-end Luxury Items'],
  },
];

export const DEFAULT_APPLICABLE_GST_RATES: number[] = [0, 5, 12, 18, 28];

export function getApplicableGstSlabs(applicableRates?: number[]): GSTSlab[] {
  if (!applicableRates || applicableRates.length === 0) {
    return ALL_INDIAN_GST_SLABS.filter((slab) => DEFAULT_APPLICABLE_GST_RATES.includes(slab.rate));
  }
  return ALL_INDIAN_GST_SLABS.filter((slab) => applicableRates.includes(slab.rate));
}
