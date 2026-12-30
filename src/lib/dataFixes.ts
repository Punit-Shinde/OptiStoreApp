import type * as SQLite from 'expo-sqlite';

const FLAG = 'data_fixes_v1';

/**
 * One-time repair of records saved by earlier versions. Runs at startup and again after restoring an old backup.
 */
export async function runDataFixes(db: SQLite.SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_config WHERE key = ?', [FLAG]);
  if (done) return;

  await db.withTransactionAsync(async () => {
    // Bills used to save the SKU in the HSN column
    await db.execAsync(`
      UPDATE transaction_items
      SET hsn_code_snapshot = COALESCE((SELECT hsn_code FROM items WHERE items.id = transaction_items.item_id), '0000')
      WHERE hsn_code_snapshot = (SELECT sku FROM items WHERE items.id = transaction_items.item_id);
    `);

    // Cash entries used to be recognised by words in the note. Record the payment mode instead.
    await db.execAsync(`
      UPDATE ledger_entries
      SET payment_mode = 'CASH'
      WHERE payment_mode IS NULL
        AND COALESCE(notes, '') NOT LIKE '%[UPI]%'
        AND COALESCE(notes, '') NOT LIKE '%[BANK]%'
        AND COALESCE(notes, '') NOT LIKE '%Variance (Shift Audit)%'
        AND COALESCE(notes, '') NOT LIKE '%(Unpaid/Due)%'
        AND (
          account_category = 'EXPENSE'
          OR ((account_category IN ('SALARY', 'PAYABLE') OR (account_category = 'RECEIVABLE' AND entry_type = 'CREDIT'))
              AND (notes LIKE '%cash%' OR notes LIKE '%till%'))
        );
    `);

    // Unpaid supplier slips were saved as if they had been paid
    await db.execAsync(`
      UPDATE ledger_entries SET entry_type = 'CREDIT'
      WHERE account_category = 'PAYABLE' AND entry_type = 'DEBIT' AND notes LIKE 'Kaccha Slip Memo%(Unpaid/Due)';
    `);
    // Slips paid on the spot must not reduce older dues to that supplier
    await db.execAsync(`
      UPDATE ledger_entries SET contact_id = NULL
      WHERE account_category = 'EXPENSE' AND notes LIKE 'Kaccha Slip Memo%(Paid from Till Cash)';
    `);

    await db.runAsync("INSERT OR REPLACE INTO app_config (key, value) VALUES (?, '1')", [FLAG]);
  });
}
