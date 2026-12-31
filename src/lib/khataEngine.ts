import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';

export interface ContactBalance {
  id: string;
  name: string;
  phone: string;
  creditLimit: number; // In Paise
  calculatedBalance: number; // Positive = They owe us (Receivable), Negative = We owe them (Payable)
}

export interface LedgerEntryItem {
  id: string;
  contact_id: string;
  transaction_id?: string | null;
  account_category: string;
  entry_type: 'DEBIT' | 'CREDIT' | string;
  amount: number; // In Paise
  notes?: string | null;
  created_at: number;
}

/**
 * Computes live contact balances dynamically using the idx_ledger_contact_active covering index
 */
export async function getContactBalances(
  db: SQLite.SQLiteDatabase,
  type: 'CUSTOMER' | 'SUPPLIER',
): Promise<ContactBalance[]> {
  return await db.getAllAsync<ContactBalance>(
    `SELECT 
       c.id, 
       c.name, 
       c.phone, 
       c.credit_limit AS creditLimit,
       COALESCE(SUM(
         CASE 
           WHEN c.type = 'CUSTOMER' THEN
             CASE WHEN l.entry_type = 'DEBIT' THEN l.amount WHEN l.entry_type = 'CREDIT' THEN -l.amount ELSE 0 END
           ELSE
             CASE WHEN l.entry_type = 'CREDIT' THEN l.amount WHEN l.entry_type = 'DEBIT' THEN -l.amount ELSE 0 END
         END
       ), 0) AS calculatedBalance
     FROM contacts c
     LEFT JOIN ledger_entries l ON c.id = l.contact_id AND l.is_deleted = 0
     WHERE c.type = ? AND c.is_active = 1 AND c.is_deleted = 0
     GROUP BY c.id
     ORDER BY calculatedBalance DESC`,
    [type],
  );
}

/**
 * Fetches ledger statement items for a specific contact
 */
export async function getContactLedgerEntries(
  db: SQLite.SQLiteDatabase,
  contactId: string,
): Promise<LedgerEntryItem[]> {
  return await db.getAllAsync<LedgerEntryItem>(
    `SELECT id, contact_id, transaction_id, account_category, entry_type, amount, notes, created_at
     FROM ledger_entries
     WHERE contact_id = ? AND is_deleted = 0
     ORDER BY created_at DESC`,
    [contactId],
  );
}

/**
 * Records credit (udhar) given to a customer: DEBITS receivable, so the amount owed goes up.
 * No money changes hands, so the cash shift is deliberately left untouched.
 */
export async function recordKhataCredit(
  db: SQLite.SQLiteDatabase,
  params: { contactId: string; amountPaise: number; notes?: string },
): Promise<{ ledgerId: string }> {
  const { contactId, amountPaise, notes } = params;
  if (amountPaise <= 0) {
    throw new Error('Credit amount must be greater than zero.');
  }

  const ledgerId = Crypto.randomUUID();
  await db.runAsync(
    `INSERT INTO ledger_entries (
      id, contact_id, transaction_id, account_category, entry_type,
      amount, receipt_image_path, notes, is_deleted, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      ledgerId,
      contactId,
      null,
      'RECEIVABLE',
      'DEBIT',
      amountPaise,
      null,
      notes || 'Credit given (Udhar)',
      0,
      Date.now(),
    ],
  );

  return { ledgerId };
}

/**
 * Records an inward customer repayment or outward vendor payment atomically
 */
export async function recordKhataPayment(
  db: SQLite.SQLiteDatabase,
  params: {
    contactId: string;
    contactType: 'CUSTOMER' | 'SUPPLIER';
    amountPaise: number;
    paymentMode: 'CASH' | 'UPI' | 'BANK';
    notes?: string;
  },
): Promise<{ ledgerId: string }> {
  const { contactId, contactType, amountPaise, paymentMode, notes } = params;
  if (amountPaise <= 0) {
    throw new Error('Payment amount must be greater than zero.');
  }

  const ledgerId = Crypto.randomUUID();
  const now = Date.now();

  // Inward Customer Payment: CREDITS receivable (reduces debt)
  // Outward Supplier Payment: DEBITS payable (reduces liability)
  const entryType = contactType === 'CUSTOMER' ? 'CREDIT' : 'DEBIT';
  const accountCategory = contactType === 'CUSTOMER' ? 'RECEIVABLE' : 'PAYABLE';

  await db.withTransactionAsync(async () => {
    // 1. Insert Ledger Entry
    await db.runAsync(
      `INSERT INTO ledger_entries (
        id, contact_id, transaction_id, account_category, entry_type,
        amount, receipt_image_path, notes, is_deleted, created_at, payment_mode
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ledgerId,
        contactId,
        null,
        accountCategory,
        entryType,
        amountPaise,
        null,
        notes ||
          `${contactType === 'CUSTOMER' ? 'Customer Payment Received' : 'Supplier Payment Disbursed'} (${paymentMode})`,
        0,
        now,
        paymentMode,
      ],
    );

    // 2. If paid in cash, reflect in active cash shift if currently open
    if (paymentMode === 'CASH') {
      const activeShift = await db.getFirstAsync<{ id: string; expected_cash: number }>(
        "SELECT id, expected_cash FROM cash_shifts WHERE status = 'OPEN' ORDER BY opened_at DESC LIMIT 1",
      );

      if (activeShift) {
        // Inward customer cash adds to drawer; outward supplier cash subtracts from drawer
        const delta = contactType === 'CUSTOMER' ? amountPaise : -amountPaise;
        const newExpected = Math.max(0, activeShift.expected_cash + delta);
        await db.runAsync('UPDATE cash_shifts SET expected_cash = ? WHERE id = ?', [newExpected, activeShift.id]);
      }
    }
  });

  return { ledgerId };
}
