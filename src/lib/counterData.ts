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

export async function markBillPrinted(billId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE transactions SET print_status = ?, updated_at = ? WHERE id = ?', [
    'PRINTED',
    Date.now(),
    billId,
  ]);
}
