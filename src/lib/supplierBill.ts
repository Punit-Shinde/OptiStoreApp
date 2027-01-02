import type * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import { getCurrentFinancialYear } from './db';
import { parseAmount } from './utils';

/** Amounts are in paise */
export interface BillLine {
  description: string;
  qty: number;
  lineTotal: number;
  /** Empty for an item that is not in Stock yet */
  matchedItemId?: string;
}

interface GstOptions {
  /** The item prices on the bill already have the GST in them */
  gstIncluded: boolean;
  /** Only a store with a GSTIN gets the GST back. For others it is part of the cost. */
  canClaimGst: boolean;
}

export type WorkedOutBill = ReturnType<typeof workOutBill>;

/** What is owed, the GST that can be claimed, and what each item really cost */
export function workOutBill(items: BillLine[], gst: number, { gstIncluded, canClaimGst }: GstOptions) {
  const itemsTotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const netPayable = itemsTotal + (gstIncluded ? 0 : gst);
  let soFar = 0;
  let gstSoFar = 0;
  const lines = items.map((item) => {
    // Shared by amount. Counting from the running total keeps the parts adding up to the GST on the bill.
    soFar += item.lineTotal;
    const upToHere = itemsTotal > 0 ? Math.round((gst * soFar) / itemsTotal) : 0;
    const share = upToHere - gstSoFar;
    gstSoFar = upToHere;
    const beforeGst = item.lineTotal - (gstIncluded ? share : 0);
    const cost = canClaimGst ? beforeGst : beforeGst + share;
    return { ...item, cost, gst: canClaimGst ? share : 0, unitCost: Math.round(cost / item.qty) };
  });
  const claimable = canClaimGst ? gst : 0;
  return { lines, netPayable, claimable, costTotal: netPayable - claimable };
}

/** What is wrong with the GST typed in, or '' */
export function gstProblem(typed: string, itemsTotal: number, gstIncluded: boolean): string {
  const clean = typed.replace(/[₹,\s]/g, '');
  if (!clean) return '';
  if (!/^\d*\.?\d*$/.test(clean)) return 'Enter the GST amount in rupees, not a percent.';
  const gst = Math.round(parseAmount(clean) * 100);
  const beforeGst = itemsTotal - (gstIncluded ? gst : 0);
  // The highest GST rate is 40%. One rupee is left for rounding on the bill.
  return gst > beforeGst * 0.4 + 100 ? 'This is more than 40% of the items. Check the GST amount.' : '';
}

/** Adds the stock, the bill and what is owed. Gives false when this supplier's bill was saved before. */
export async function saveSupplierBill(
  db: SQLite.SQLiteDatabase,
  details: { supplierId: string; billNumber: string; billTime: number; photo: string; bill: WorkedOutBill },
): Promise<boolean> {
  const { supplierId, billTime, photo, bill } = details;
  const now = Date.now();
  const txId = Crypto.randomUUID();
  let billNumber = details.billNumber.trim() || `PUR-${txId.slice(0, 8)}`;
  const sameNumber = await db.getFirstAsync<{ contact_id: string; transaction_type: string }>(
    'SELECT contact_id, transaction_type FROM transactions WHERE invoice_number = ?',
    [billNumber],
  );
  if (sameNumber?.transaction_type === 'PURCHASE' && sameNumber.contact_id === supplierId) return false;
  // Two suppliers can use the same bill number
  if (sameNumber) billNumber += ` (${txId.slice(0, 4)})`;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO transactions (
        id, invoice_number, financial_year, contact_id, transaction_type,
        total_amount, tax_amount, net_payable, payment_mode,
        cash_paid, upi_paid, khata_added, upi_reference,
        print_status, status, receipt_image_path, is_deleted,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'PURCHASE', ?, ?, ?, 'CREDIT', 0, 0, ?, null, 'COMPLETED', 'COMPLETED', ?, 0, ?, ?)`,
      [
        txId,
        billNumber,
        getCurrentFinancialYear(new Date(billTime)),
        supplierId,
        bill.costTotal,
        bill.claimable,
        bill.netPayable,
        bill.netPayable,
        photo,
        billTime,
        now,
      ],
    );

    for (const line of bill.lines) {
      let itemId = line.matchedItemId;
      if (itemId) {
        await db.runAsync(
          'UPDATE items SET current_stock = current_stock + ?, cost_price = ?, updated_at = ? WHERE id = ?',
          [line.qty, line.unitCost, now, itemId],
        );
      } else {
        itemId = Crypto.randomUUID();
        await db.runAsync(
          `INSERT INTO items (
            id, name, sku, item_type, unit, cost_price, selling_price,
            cgst_rate, sgst_rate, igst_rate, current_stock, reorder_level,
            image_path, is_active, is_deleted, created_at, updated_at
          ) VALUES (?, ?, ?, 'trading_good', 'pcs', ?, ?, 900, 900, 1800, ?, 5, null, 1, 0, ?, ?)`,
          [
            itemId,
            line.description,
            `SKU-${itemId.slice(0, 8).toUpperCase()}`,
            line.unitCost,
            Math.round(line.unitCost * 1.3),
            line.qty,
            now,
            now,
          ],
        );
      }
      // The bill gives one GST amount, so the rate of each item is not known
      await db.runAsync(
        `INSERT INTO transaction_items (
          id, transaction_id, item_id, item_name_snapshot, hsn_code_snapshot,
          unit_cost_snapshot, unit_sold_snapshot, cgst_rate_snapshot,
          sgst_rate_snapshot, igst_rate_snapshot, quantity,
          taxable_amount, tax_total, line_total
        ) VALUES (?, ?, ?, ?, '0000', ?, ?, 0, 0, 0, ?, ?, ?, ?)`,
        [
          Crypto.randomUUID(),
          txId,
          itemId,
          line.description,
          line.unitCost,
          line.unitCost,
          line.qty,
          line.cost,
          line.gst,
          line.cost + line.gst,
        ],
      );
    }

    await db.runAsync(
      `INSERT INTO ledger_entries (
        id, contact_id, transaction_id, account_category, entry_type,
        amount, receipt_image_path, notes, is_deleted, created_at
      ) VALUES (?, ?, ?, 'PAYABLE', 'CREDIT', ?, ?, ?, 0, ?)`,
      [
        Crypto.randomUUID(),
        supplierId,
        txId,
        bill.netPayable,
        photo,
        `Inward bill: ${details.billNumber.trim() || 'Vendor Slip'}`,
        billTime,
      ],
    );
  });
  return true;
}
