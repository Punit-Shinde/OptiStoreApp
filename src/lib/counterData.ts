import { getDatabase } from './db';
import { getContactBalances } from './khataEngine';

/** Small database lookups the counter needs while billing */

/** The register shift that cash goes into or out of, or null when none is open */
export async function getOpenShiftId(): Promise<string | null> {
  const db = await getDatabase();
  const shift = await db.getFirstAsync<{ id: string }>(
    "SELECT id FROM cash_shifts WHERE status = 'OPEN' ORDER BY opened_at DESC LIMIT 1",
  );
  return shift?.id ?? null;
}

/** What a customer owes now, in paise */
export async function getCustomerDuePaise(customerId: string): Promise<number> {
  const balances = await getContactBalances(await getDatabase(), 'CUSTOMER');
  return balances.find((b) => b.id === customerId)?.calculatedBalance || 0;
}

/** How many of each product were sold since `start`, less returns */
export async function getUnitsSold(start: number): Promise<Map<string, number>> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ id: string; sold: number }>(
    `SELECT ti.item_id AS id, SUM(ti.quantity) AS sold
     FROM transaction_items ti JOIN transactions t ON ti.transaction_id = t.id
     WHERE t.transaction_type IN ('SALE', 'RETURN') AND t.status IN ('COMPLETED', 'Paid', 'PENDING_UPI')
       AND t.is_deleted = 0 AND t.created_at >= ?
     GROUP BY ti.item_id`,
    [start],
  );
  return new Map(rows.map((row) => [row.id, row.sold]));
}

export async function markBillPrinted(billId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE transactions SET print_status = ?, updated_at = ? WHERE id = ?', [
    'PRINTED',
    Date.now(),
    billId,
  ]);
}
