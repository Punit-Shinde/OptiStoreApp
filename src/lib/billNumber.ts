import type * as SQLite from 'expo-sqlite';

export const DEFAULT_BILL_PREFIX = 'CE';
/** GST allows 16 characters in a number. CN and the year take the rest. */
export const MAX_BILL_PREFIX = 3;

/** Names ending in CN are kept for credit notes, so the two can never share a number */
export const isBillPrefix = (prefix: string) => /^[A-Z0-9]{1,3}$/.test(prefix) && !prefix.endsWith('CN');

/** First letters of the store name, such as SGS for Sharma General Store */
export function suggestBillPrefix(storeName: string): string {
  const words = storeName.toUpperCase().match(/[A-Z0-9]+/g) || [];
  const choices = [words.map((word) => word[0]).join(''), words.join('')].map((text) => text.slice(0, MAX_BILL_PREFIX));
  return choices.find((text) => text.length > 1 && isBillPrefix(text)) || DEFAULT_BILL_PREFIX;
}

/**
 * Gives out the next bill or credit note number. Call it inside the transaction that saves the bill,
 * so a failed save does not leave a gap. The count carries on when the owner changes the prefix.
 */
export async function takeBillNumber(
  db: SQLite.SQLiteDatabase,
  kind: 'SALE' | 'RETURN',
  { fyString, fyShort }: { fyString: string; fyShort: string },
): Promise<string> {
  const key = kind === 'SALE' ? fyString : `CN ${fyString}`;
  const row = await db.getFirstAsync<{ last_sequence_number: number }>(
    'SELECT last_sequence_number FROM invoice_sequences WHERE financial_year = ?',
    [key],
  );
  const profile = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_config WHERE key = 'business_profile'",
  );
  let saved = '';
  try {
    saved = JSON.parse(profile?.value || '{}').invoicePrefix || '';
  } catch {}
  const prefix = (isBillPrefix(saved) ? saved : DEFAULT_BILL_PREFIX) + (kind === 'RETURN' ? 'CN' : '');

  let next = row?.last_sequence_number || 0;
  let number: string;
  // Supplier bills share the table, and one of them may already have this number
  do {
    next += 1;
    number = `${prefix}/${fyShort}/${String(next).padStart(4, '0')}`;
  } while (await db.getFirstAsync('SELECT id FROM transactions WHERE invoice_number = ?', [number]));

  await db.runAsync(
    'INSERT OR REPLACE INTO invoice_sequences (financial_year, prefix, last_sequence_number) VALUES (?, ?, ?)',
    [key, prefix, next],
  );
  return number;
}
