import * as Crypto from 'expo-crypto';
import type * as SQLite from 'expo-sqlite';
import { takeBillNumber } from './billNumber';
import { getIndianFinancialYear } from './checkoutEngine';
import type { TransactionItemRow, TransactionRow } from './db';

/**
 * A return is saved as its own transaction (a credit note) with minus amounts, linked to the bill by `return_of`.
 * The bill never changes, and adding up SALE and RETURN rows gives the right sales, GST, profit and cash.
 */

export type RefundMode = 'CASH' | 'UPI' | 'KHATA';

export interface ReturnLine {
  /** Row in transaction_items */
  lineId: string;
  name: string;
  sold: number;
  returned: number;
  /** For all of the quantity sold, in paise, after its share of the bill discount */
  totalPaise: number;
  taxPaise: number;
}

export interface ReturnRequest {
  billId: string;
  items: { lineId: string; qty: number }[];
  refundMode: RefundMode;
  /** Off for damaged goods: their cost then stays in the accounts as a loss */
  restock: boolean;
  /** Cash can only leave an open drawer, when the store uses the Cash Register */
  needsOpenShift: boolean;
}

// Adding and taking away part units, such as 0.1 kg, leaves tiny errors
const cleanQty = (qty: number) => Math.round(qty * 1000) / 1000;

/** Worked out from the total returned so far, so several part returns add up to the bill exactly */
const share = (paise: number, line: ReturnLine, qty: number) =>
  Math.round((paise * cleanQty(line.returned + qty)) / line.sold) - Math.round((paise * line.returned) / line.sold);

/** What goes back to the customer for this quantity, with GST, in paise */
export const getRefundPaise = (line: ReturnLine, qty: number) => share(line.totalPaise, line, qty);

async function readBill(
  db: SQLite.SQLiteDatabase,
  billId: string,
): Promise<{ bill: TransactionRow; rows: TransactionItemRow[]; lines: ReturnLine[] }> {
  const bill = await db.getFirstAsync<TransactionRow>(
    "SELECT * FROM transactions WHERE id = ? AND transaction_type = 'SALE' AND is_deleted = 0",
    [billId],
  );
  if (!bill) throw new Error('This bill was not found.');
  const rows = await db.getAllAsync<TransactionItemRow>('SELECT * FROM transaction_items WHERE transaction_id = ?', [
    billId,
  ]);
  const back = await db.getAllAsync<{ line_id: string; qty: number }>(
    `SELECT ti.return_of AS line_id, -SUM(ti.quantity) AS qty
     FROM transaction_items ti JOIN transactions t ON ti.transaction_id = t.id
     WHERE t.return_of = ? AND t.is_deleted = 0 GROUP BY ti.return_of`,
    [billId],
  );
  // Bills from early versions kept the discount only in the bill total, so share it out here
  const lineSum = rows.reduce((sum, row) => sum + row.line_total, 0);
  const ratio = lineSum > 0 ? bill.net_payable / lineSum : 1;
  const returned = new Map(back.map((row) => [row.line_id, cleanQty(row.qty)]));
  const lines = rows.map((row) => ({
    lineId: row.id,
    name: row.item_name_snapshot,
    sold: row.quantity,
    returned: returned.get(row.id) || 0,
    totalPaise: Math.round(row.line_total * ratio),
    taxPaise: Math.round(row.tax_total * ratio),
  }));
  return { bill, rows, lines };
}

/** The items on a bill, with how many of each already came back */
export async function loadReturnLines(db: SQLite.SQLiteDatabase, billId: string): Promise<ReturnLine[]> {
  return (await readBill(db, billId)).lines;
}

export async function saveReturn(
  db: SQLite.SQLiteDatabase,
  request: ReturnRequest,
): Promise<{ returnId: string; noteNumber: string; refundPaise: number }> {
  const { billId, refundMode, restock } = request;
  const returnId = Crypto.randomUUID();
  const now = new Date();
  const time = now.getTime();
  let noteNumber = '';
  let refundPaise = 0;

  await db.withTransactionAsync(async () => {
    const { bill, rows, lines } = await readBill(db, billId);
    if (bill.status === 'PENDING_UPI') throw new Error('This bill is not paid yet. Mark it as paid, or cancel it.');

    const items = request.items
      .filter((item) => item.qty > 0)
      .map(({ lineId, qty }) => {
        const row = rows.find((r) => r.id === lineId);
        const line = lines.find((l) => l.lineId === lineId);
        if (!row || !line) throw new Error('This item is not on the bill.');
        if (cleanQty(line.returned + qty) > line.sold) {
          throw new Error(`Only ${cleanQty(line.sold - line.returned)} of ${line.name} can still be returned.`);
        }
        const total = share(line.totalPaise, line, qty);
        const tax = share(line.taxPaise, line, qty);
        return { row, qty, total, tax };
      });
    if (!items.length) throw new Error('Choose at least one item to return.');

    // Money that was never paid must not be handed out
    if (bill.khata_added > 0 && refundMode !== 'KHATA') {
      throw new Error('This bill was on udhar, so its refund goes to Khata.');
    }
    const hasKhata =
      refundMode === 'KHATA' &&
      (await db.getFirstAsync('SELECT id FROM contacts WHERE id = ?', [bill.contact_id || '']));
    if (refundMode === 'KHATA' && !hasKhata) throw new Error('This bill has no customer to add the refund to.');
    if (refundMode === 'CASH' && request.needsOpenShift) {
      const shift = await db.getFirstAsync("SELECT id FROM cash_shifts WHERE status = 'OPEN' LIMIT 1");
      if (!shift) throw new Error('Open the cash register before giving cash back.');
    }

    refundPaise = items.reduce((sum, item) => sum + item.total, 0);
    const taxPaise = items.reduce((sum, item) => sum + item.tax, 0);
    const year = getIndianFinancialYear(now);
    noteNumber = await takeBillNumber(db, 'RETURN', year);
    const paidBy = (mode: RefundMode) => (refundMode === mode ? -refundPaise : 0);

    await db.runAsync(
      `INSERT INTO transactions (
        id, invoice_number, financial_year, contact_id, transaction_type,
        total_amount, tax_amount, net_payable, payment_mode,
        cash_paid, upi_paid, khata_added, status,
        seller_trade_name_snapshot, seller_gstin_snapshot, seller_address_snapshot, seller_phone_snapshot,
        is_deleted, created_at, updated_at, return_of
      ) VALUES (?, ?, ?, ?, 'RETURN', ?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, ?, ?, ?, 0, ?, ?, ?)`,
      [
        returnId,
        noteNumber,
        year.fyString,
        bill.contact_id || null,
        taxPaise - refundPaise,
        -taxPaise,
        -refundPaise,
        refundMode,
        paidBy('CASH'),
        paidBy('UPI'),
        paidBy('KHATA'),
        bill.seller_trade_name_snapshot || null,
        bill.seller_gstin_snapshot ?? null,
        bill.seller_address_snapshot || null,
        bill.seller_phone_snapshot || null,
        time,
        time,
        billId,
      ],
    );

    for (const { row, qty, total, tax } of items) {
      await db.runAsync(
        `INSERT INTO transaction_items (
          id, transaction_id, item_id, item_name_snapshot, hsn_code_snapshot,
          unit_cost_snapshot, unit_sold_snapshot, cgst_rate_snapshot, sgst_rate_snapshot, igst_rate_snapshot,
          quantity, taxable_amount, tax_total, line_total, return_of
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          Crypto.randomUUID(),
          returnId,
          row.item_id,
          row.item_name_snapshot,
          row.hsn_code_snapshot,
          restock ? row.unit_cost_snapshot : 0,
          row.unit_sold_snapshot,
          row.cgst_rate_snapshot,
          row.sgst_rate_snapshot,
          row.igst_rate_snapshot,
          -qty,
          tax - total,
          -tax,
          -total,
          row.id,
        ],
      );
      if (restock) {
        await db.runAsync('UPDATE items SET current_stock = ROUND(current_stock + ?, 6), updated_at = ? WHERE id = ?', [
          qty,
          time,
          row.item_id,
        ]);
      }
    }

    if (refundMode === 'KHATA' && refundPaise > 0) {
      await db.runAsync(
        `INSERT INTO ledger_entries (
          id, contact_id, transaction_id, account_category, entry_type, amount, notes, is_deleted, created_at
        ) VALUES (?, ?, ?, 'RECEIVABLE', 'CREDIT', ?, ?, 0, ?)`,
        [
          Crypto.randomUUID(),
          bill.contact_id || null,
          returnId,
          refundPaise,
          `Return ${noteNumber} against invoice ${bill.invoice_number}`,
          time,
        ],
      );
    }

    await db.runAsync(
      `INSERT INTO sync_outbox (mutation_id, table_name, record_id, action, payload, created_at, sync_status)
       VALUES (?, 'transactions', ?, 'INSERT', ?, ?, 'PENDING')`,
      [Crypto.randomUUID(), returnId, JSON.stringify({ returnId, noteNumber, billId, refundPaise, refundMode }), time],
    );
  });

  return { returnId, noteNumber, refundPaise };
}
