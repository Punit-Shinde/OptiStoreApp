import type * as SQLite from 'expo-sqlite';
import { calculateCartTotals } from '../lib/cartTotals';
import { executeBulletproofCheckout, type CheckoutPayload } from '../lib/checkoutEngine';
import { DEFAULT_FEATURE_FLAGS } from '../lib/businessConfig';
import { generateUUID, type ContactRow, type ItemRow } from '../lib/db';
import { localDateString } from '../lib/utils';

export const PRACTICE_DAYS = 40;
const MINUTE = 60_000;
const demoId = () => `demo-${generateUUID()}`;

const STAFF = [
  { name: 'Ramesh Patil', role: 'Sales Assistant', type: 'MONTHLY', pay: 1_400_000 },
  { name: 'Asha More', role: 'Cashier', type: 'MONTHLY', pay: 1_600_000 },
  { name: 'Imran Shaikh', role: 'Helper', type: 'DAILY', pay: 50_000 },
];
const EXPENSES = [
  { every: 30, notes: 'Rent: Shop rent', paise: 1_200_000, mode: 'BANK' },
  { every: 30, notes: 'Electricity: Light bill', paise: 240_000, mode: 'UPI' },
  { every: 6, notes: 'Tea & Snacks: Tea for staff', paise: 18_000, mode: 'UPI' },
];

/** The same day always gets the same bills, so two test runs can be compared. */
const pick = <T>(list: T[], n: number): T => list[n % list.length];

/** Adds past bills, expenses, staff and attendance, so reports have something to show. */
export async function addPracticeHistory(db: SQLite.SQLiteDatabase): Promise<void> {
  const items = await db.getAllAsync<ItemRow>(
    "SELECT * FROM items WHERE is_deleted = 0 AND selling_price > 0 AND item_type != 'raw_material' ORDER BY id",
  );
  const customers = await db.getAllAsync<ContactRow>(
    "SELECT * FROM contacts WHERE type = 'CUSTOMER' AND is_deleted = 0 ORDER BY id",
  );
  if (items.length === 0) return;

  const now = new Date();
  /** That many days ago, during shop hours. Never later than now. */
  const at = (daysAgo: number, minutes: number) => {
    if (daysAgo === 0) return new Date(now.getTime() - (240 - minutes / 3) * MINUTE);
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 10, minutes);
  };

  await db.withTransactionAsync(async () => {
    // Replace what an earlier run added
    await db.runAsync("DELETE FROM ledger_entries WHERE id LIKE 'demo-%' OR staff_id LIKE 'demo-%'");
    await db.runAsync("DELETE FROM staff_attendance WHERE staff_id LIKE 'demo-%'");
    await db.runAsync("DELETE FROM staff WHERE id LIKE 'demo-%'");

    for (const [i, person] of STAFF.entries()) {
      const id = demoId();
      await db.runAsync(
        'INSERT INTO staff (id, name, phone, role, salary_type, base_salary, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)',
        [id, person.name, '+91 00000 00000', person.role, person.type, person.pay, at(PRACTICE_DAYS, 0).getTime()],
      );
      for (let day = PRACTICE_DAYS; day >= 1; day--) {
        const n = day * 7 + i * 5;
        await db.runAsync('INSERT INTO staff_attendance (id, staff_id, date, status) VALUES (?, ?, ?, ?)', [
          demoId(),
          id,
          localDateString(at(day, 0)),
          n % 13 === 0 ? 'ABSENT' : n % 11 === 0 ? 'HALF_DAY' : 'PRESENT',
        ]);
      }
    }
    for (const expense of EXPENSES) {
      for (let day = PRACTICE_DAYS - 1; day >= 0; day -= expense.every) {
        await db.runAsync(
          `INSERT INTO ledger_entries (
            id, contact_id, transaction_id, account_category, entry_type,
            amount, receipt_image_path, notes, is_deleted, created_at, payment_mode
          ) VALUES (?, null, null, 'EXPENSE', 'DEBIT', ?, null, ?, 0, ?, ?)`,
          [demoId(), expense.paise, `${expense.notes} [${expense.mode}]`, at(day, 30).getTime(), expense.mode],
        );
      }
    }
  });

  // Past bills go through the real checkout, so their GST, numbers and Khata entries are right
  let n = 0;
  for (let day = PRACTICE_DAYS; day >= 0; day--) {
    const bills = day === 0 ? 4 : 1 + ((day * 5) % 4);
    for (let b = 0; b < bills; b++, n++) {
      const lines = [items[(n * 3) % items.length], items[(n * 7 + 1) % items.length]].slice(0, 1 + (n % 2));
      const cart = [...new Set(lines)].map((item, i) => ({
        itemId: item.id,
        name: item.name,
        hsn: item.hsn_code,
        costPrice: item.cost_price,
        sellingPrice: item.selling_price,
        cgstRate: item.cgst_rate,
        sgstRate: item.sgst_rate,
        igstRate: item.igst_rate,
        qty: 1 + ((n + i) % 4),
      }));
      const total = calculateCartTotals(cart, 0, false).netPayable;
      const customer = customers.length > 0 && n % 3 === 0 ? pick(customers, n / 3) : undefined;
      const isLast = day === 0 && b === bills - 1;
      const mode: CheckoutPayload['mode'] = isLast ? 'UPI' : customer && n % 9 === 0 ? 'KHATA' : n % 2 ? 'UPI' : 'CASH';
      const name = customer?.name || 'Walk-in Cashier Sale';
      await executeBulletproofCheckout(
        db,
        {
          at: at(day, 45 + b * 130),
          customerId: customer?.id,
          customerName: name,
          isInterState: false,
          mode,
          cashPaid: mode === 'CASH' ? total : 0,
          upiPaid: mode === 'UPI' ? total : 0,
          khataAdded: mode === 'KHATA' ? total : 0,
          // One unpaid UPI bill, so the alert for it can be tested
          upiRef: isLast ? 'PENDING' : undefined,
          items: cart,
          meta: { customerName: name, customerPhone: customer?.phone, channel: 'retail', invoiceType: 'tax-invoice' },
        },
        // Past cash bills do not need an open shift
        { ...DEFAULT_FEATURE_FLAGS, enableCashRegister: false },
      );
    }
  }

  // The bills are history: stock stays as the sample set it
  await db.withTransactionAsync(async () => {
    for (const item of items) {
      await db.runAsync('UPDATE items SET current_stock = ? WHERE id = ?', [item.current_stock, item.id]);
    }
  });
}
