import * as Crypto from 'expo-crypto';
import type * as SQLite from 'expo-sqlite';
import type { TransactionItemRow, TransactionRow } from './db';

/** What can be done with a bill whose UPI money has not come: take it in cash, or cancel the bill. */

export interface UnpaidBillRules {
  /** Cash can only move through an open drawer, when the store uses the Cash Register */
  needsOpenShift: boolean;
  /** Food made to order cannot go back on the shelf, nor can its ingredients */
  madeToOrder: boolean;
}

async function readUnpaid(db: SQLite.SQLiteDatabase, billId: string): Promise<TransactionRow> {
  const bill = await db.getFirstAsync<TransactionRow>(
    "SELECT * FROM transactions WHERE id = ? AND transaction_type = 'SALE' AND is_deleted = 0",
    [billId],
  );
  if (!bill) throw new Error('This bill was not found.');
  if (bill.status !== 'PENDING_UPI') throw new Error('This bill is not waiting for payment any more.');
  return bill;
}

/**
 * The drawer counts cash on bills made since it was opened. Cash that moves today for an older bill needs its own
 * entry, or the drawer would not match at closing.
 */
async function moveCash(
  db: SQLite.SQLiteDatabase,
  bill: TransactionRow,
  way: 'CREDIT' | 'DEBIT',
  paise: number,
  notes: string,
  needsOpenShift: boolean,
): Promise<void> {
  if (!(paise > 0)) return;
  const shift = await db.getFirstAsync<{ opened_at: number }>(
    "SELECT opened_at FROM cash_shifts WHERE status = 'OPEN' ORDER BY opened_at DESC LIMIT 1",
  );
  if (!shift) {
    if (needsOpenShift) throw new Error('Open the cash drawer first.');
    return;
  }
  if (bill.created_at >= shift.opened_at) return;
  await db.runAsync(
    `INSERT INTO ledger_entries (
      id, contact_id, transaction_id, account_category, entry_type, amount, notes, is_deleted, created_at, payment_mode
    ) VALUES (?, NULL, ?, 'CASH_FLOAT', ?, ?, ?, 0, ?, 'CASH')`,
    [Crypto.randomUUID(), bill.id, way, paise, notes, Date.now()],
  );
}

/** Tells a later sync that the bill changed */
const noteChange = (db: SQLite.SQLiteDatabase, billId: string, change: object) =>
  db.runAsync(
    `INSERT INTO sync_outbox (mutation_id, table_name, record_id, action, payload, created_at, sync_status)
     VALUES (?, 'transactions', ?, 'UPDATE', ?, ?, 'PENDING')`,
    [Crypto.randomUUID(), billId, JSON.stringify(change), Date.now()],
  );

/** The customer paid the UPI part in cash instead */
export async function payUnpaidInCash(
  db: SQLite.SQLiteDatabase,
  billId: string,
  { needsOpenShift }: Pick<UnpaidBillRules, 'needsOpenShift'>,
): Promise<{ paidPaise: number }> {
  let paidPaise = 0;
  await db.withTransactionAsync(async () => {
    const bill = await readUnpaid(db, billId);
    paidPaise = bill.upi_paid;
    await moveCash(db, bill, 'CREDIT', paidPaise, `Cash for bill ${bill.invoice_number}`, needsOpenShift);
    await db.runAsync(
      `UPDATE transactions SET status = 'COMPLETED', cash_paid = cash_paid + upi_paid, upi_paid = 0, upi_reference = NULL,
         payment_mode = ?, updated_at = ? WHERE id = ?`,
      [bill.khata_added > 0 ? 'SPLIT' : 'CASH', Date.now(), billId],
    );
    await noteChange(db, billId, { billId, status: 'COMPLETED', paidInCash: paidPaise });
  });
  return { paidPaise };
}

/** Keeps the bill and its number, marked as cancelled, and undoes its stock, udhar and cash */
export async function cancelUnpaidBill(
  db: SQLite.SQLiteDatabase,
  billId: string,
  { needsOpenShift, madeToOrder }: UnpaidBillRules,
): Promise<{ cashBackPaise: number }> {
  let cashBackPaise = 0;
  await db.withTransactionAsync(async () => {
    const bill = await readUnpaid(db, billId);
    const now = Date.now();
    cashBackPaise = bill.cash_paid;
    const notes = `Bill ${bill.invoice_number} cancelled`;
    await moveCash(db, bill, 'DEBIT', cashBackPaise, notes, needsOpenShift);

    const rows = await db.getAllAsync<TransactionItemRow>('SELECT * FROM transaction_items WHERE transaction_id = ?', [
      billId,
    ]);
    for (const row of rows) {
      await db.runAsync(
        `UPDATE items SET current_stock = ROUND(current_stock + ?, 6), updated_at = ?
         WHERE id = ? AND NOT (? AND EXISTS (SELECT 1 FROM bill_of_materials WHERE parent_item_id = items.id))`,
        [row.quantity, now, row.item_id, madeToOrder ? 1 : 0],
      );
    }

    if (bill.khata_added > 0) {
      await db.runAsync(
        `INSERT INTO ledger_entries (
          id, contact_id, transaction_id, account_category, entry_type, amount, notes, is_deleted, created_at
        ) VALUES (?, ?, ?, 'RECEIVABLE', 'CREDIT', ?, ?, 0, ?)`,
        [Crypto.randomUUID(), bill.contact_id || null, billId, bill.khata_added, notes, now],
      );
    }
    await db.runAsync("UPDATE transactions SET status = 'Cancelled', updated_at = ? WHERE id = ?", [now, billId]);
    await noteChange(db, billId, { billId, status: 'Cancelled', cashBackPaise });
  });
  return { cashBackPaise };
}
