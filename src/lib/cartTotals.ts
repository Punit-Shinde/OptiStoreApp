export interface TotalsLineInput {
  sellingPrice: number; // Paise per unit
  qty: number;
  cgstRate: number; // Basis points
  sgstRate: number;
  igstRate: number;
}

export interface LineTotals {
  taxableAmount: number; // Paise, after its share of the discount
  cgst: number;
  sgst: number;
  igst: number;
  taxTotal: number;
  lineTotal: number;
}

export interface CartTotals {
  lines: LineTotals[];
  subtotal: number; // Paise, before discount
  discount: number;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  tax: number;
  netPayable: number;
}

/**
 * The one place bill totals are worked out, so the amount shown at the counter always equals the amount saved.
 * A bill discount is shared across lines by value, and GST is charged on what is left.
 */
export function calculateCartTotals(
  items: TotalsLineInput[],
  discountPaise: number,
  isInterState: boolean,
): CartTotals {
  const gross = items.map((i) => Math.round(i.sellingPrice * i.qty));
  const subtotal = gross.reduce((sum, g) => sum + g, 0);
  const discount = Math.min(subtotal, Math.max(0, Math.round(discountPaise) || 0));

  // Rounding against the running total makes the shares add up to the discount exactly
  let grossSoFar = 0;
  let discountSoFar = 0;
  const lines = items.map((item, i) => {
    grossSoFar += gross[i];
    const discountUpToHere = subtotal > 0 ? Math.round((discount * grossSoFar) / subtotal) : 0;
    const taxableAmount = gross[i] - (discountUpToHere - discountSoFar);
    discountSoFar = discountUpToHere;

    const cgst = isInterState ? 0 : Math.round((taxableAmount * item.cgstRate) / 10000);
    const sgst = isInterState ? 0 : Math.round((taxableAmount * item.sgstRate) / 10000);
    const igst = isInterState ? Math.round((taxableAmount * item.igstRate) / 10000) : 0;
    const taxTotal = cgst + sgst + igst;
    return { taxableAmount, cgst, sgst, igst, taxTotal, lineTotal: taxableAmount + taxTotal };
  });

  const sum = (key: keyof LineTotals) => lines.reduce((total, l) => total + l[key], 0);
  const taxable = subtotal - discount;
  const tax = sum('taxTotal');
  return {
    lines,
    subtotal,
    discount,
    taxable,
    cgst: sum('cgst'),
    sgst: sum('sgst'),
    igst: sum('igst'),
    tax,
    netPayable: taxable + tax,
  };
}
