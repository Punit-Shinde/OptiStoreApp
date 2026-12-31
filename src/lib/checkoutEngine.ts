import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import type { AppFeatureFlags } from './businessConfig';
import { calculateCartTotals } from './cartTotals';

export interface CheckoutLineItem {
  itemId: string;
  name: string;
  hsn: string;
  costPrice: number;    // In Paise
  sellingPrice: number; // In Paise
  cgstRate: number;     // Basis points (e.g. 900 = 9%)
  sgstRate: number;     // Basis points
  igstRate: number;     // Basis points
  qty: number;
}

export interface CheckoutPayload {
  customerId?: string;
  customerName?: string;
  isInterState: boolean;
  mode: 'CASH' | 'UPI' | 'KHATA' | 'SPLIT';
  cashPaid: number;   // In Paise
  upiPaid: number;    // In Paise
  khataAdded: number; // In Paise
  upiRef?: string;
  items: CheckoutLineItem[];
  discount?: number;  // In Paise, taken off before GST
  /** Ingredients to take out of stock, for shops that make items to order */
  rawMaterials?: { itemId: string; qty: number }[];
  /** Bill details that have no column of their own */
  meta?: Record<string, unknown>;
  /** When the sale happened. Now, unless practice data is being added. */
  at?: Date;
  sellerSnapshot?: {
    tradeName: string;
    gstin?: string;
    address?: string;
    phone?: string;
  };
}

export interface CheckoutResult {
  transactionId: string;
  invoiceNumber: string;
  netPayable: number; // In Paise
}

/**
 * Calculates Indian Financial Year string in YYYY-YY (e.g., "2026-27") and short format (e.g. "26-27")
 */
export function getIndianFinancialYear(date: Date = new Date()): { fyString: string; fyShort: string } {
  const month = date.getMonth(); // 0 = Jan, 3 = Apr
  const year = date.getFullYear();

  let startYear = year;
  if (month < 3) {
    startYear = year - 1;
  }
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  const startYearShort = String(startYear % 100).padStart(2, '0');

  return {
    fyString: `${startYear}-${endYearShort}`,
    fyShort: `${startYearShort}-${endYearShort}`,
  };
}

/**
 * Executes an atomic, bulletproof checkout transaction in SQLite
 */
export async function executeBulletproofCheckout(
  db: SQLite.SQLiteDatabase,
  payload: CheckoutPayload,
  featureFlags?: AppFeatureFlags
): Promise<CheckoutResult> {
  if (!payload.items || payload.items.length === 0) {
    throw new Error('Cannot checkout an empty cart.');
  }

  // 1. Line item calculation in integer paise
  const totals = calculateCartTotals(payload.items, payload.discount || 0, payload.isInterState);
  const totalTaxablePaise = totals.taxable;
  const totalTaxPaise = totals.tax;
  const netPayable = totals.netPayable;
  const calculatedLines = payload.items.map((item, i) => ({
    ...item,
    ...totals.lines[i],
    cgstRate: payload.isInterState ? 0 : item.cgstRate,
    sgstRate: payload.isInterState ? 0 : item.sgstRate,
    igstRate: payload.isInterState ? item.igstRate : 0,
  }));

  // 2. Mathematical Validation: Verify exact paise balance
  const tenderSum = payload.cashPaid + payload.upiPaid + payload.khataAdded;
  if (tenderSum !== netPayable) {
    throw new Error(
      `Tender mismatch: cash (${payload.cashPaid}) + upi (${payload.upiPaid}) + khata (${payload.khataAdded}) = ${tenderSum} paise, but net payable is ${netPayable} paise.`
    );
  }

  // 2.1. Cash Shift Guard: Cash checkout requires an active drawer shift (bypassed when Cash Register module is disabled)
  if (payload.cashPaid > 0 && featureFlags?.enableCashRegister !== false) {
    const activeShift = await db.getFirstAsync<{ id: string }>(
      "SELECT id FROM cash_shifts WHERE status = 'OPEN' LIMIT 1"
    );
    if (!activeShift) {
      throw new Error('No active cash register shift. Open a shift with float before taking cash.');
    }
  }

  // 3. Indian Financial Year Determination
  const now = payload.at || new Date();
  const timestamp = now.getTime();
  const { fyString, fyShort } = getIndianFinancialYear(now);

  const transactionId = Crypto.randomUUID();
  let officialInvoiceNum = '';

  // 4. Resolve Seller Snapshot for CGST Rule 46 Point-in-Time Compliance
  let sellerTradeName = payload.sellerSnapshot?.tradeName || '';
  let sellerGstin = payload.sellerSnapshot?.gstin || '';
  let sellerAddress = payload.sellerSnapshot?.address || '';
  let sellerPhone = payload.sellerSnapshot?.phone || '';

  if (!sellerTradeName) {
    try {
      const profRow = await db.getFirstAsync<{ value: string }>(
        "SELECT value FROM app_config WHERE key = 'business_profile'"
      );
      if (profRow?.value) {
        const prof = JSON.parse(profRow.value);
        sellerTradeName = prof.tradeName || prof.legalName || 'OptiStore Retailing';
        sellerGstin = prof.gstin || '';
        sellerAddress = prof.address || '';
        sellerPhone = prof.phone || '';
      }
    } catch {}
  }

  // 5. Atomic SQLite Transaction
  await db.withTransactionAsync(async () => {
    // 5.1. CGST Rule 46 Sequential Numbering
    const seqRow = await db.getFirstAsync<{ last_sequence_number: number; prefix: string }>(
      'SELECT last_sequence_number, prefix FROM invoice_sequences WHERE financial_year = ?',
      [fyString]
    );

    const nextSeq = (seqRow ? seqRow.last_sequence_number : 0) + 1;
    const prefix = seqRow?.prefix || 'CE';
    officialInvoiceNum = `${prefix}/${fyShort}/${nextSeq.toString().padStart(4, '0')}`;

    if (seqRow) {
      await db.runAsync(
        'UPDATE invoice_sequences SET last_sequence_number = ? WHERE financial_year = ?',
        [nextSeq, fyString]
      );
    } else {
      await db.runAsync(
        'INSERT INTO invoice_sequences (financial_year, prefix, last_sequence_number) VALUES (?, ?, ?)',
        [fyString, prefix, nextSeq]
      );
    }

    // 5.2. Master row into transactions (stamping point-in-time seller snapshots)
    const txStatus =
      payload.upiPaid > 0 && payload.upiRef === 'PENDING'
        ? 'PENDING_UPI'
        : 'COMPLETED';

    await db.runAsync(
      `INSERT INTO transactions (
        id, invoice_number, financial_year, contact_id, transaction_type,
        total_amount, tax_amount, net_payable, payment_mode,
        cash_paid, upi_paid, khata_added, upi_reference,
        print_status, status, receipt_image_path,
        seller_trade_name_snapshot, seller_gstin_snapshot, seller_address_snapshot, seller_phone_snapshot,
        is_deleted, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        transactionId,
        officialInvoiceNum,
        fyString,
        payload.customerId || 'cust-walkin',
        'SALE',
        totalTaxablePaise,
        totalTaxPaise,
        netPayable,
        payload.mode,
        payload.cashPaid,
        payload.upiPaid,
        payload.khataAdded,
        payload.upiRef || null,
        'PENDING_PRINT',
        txStatus,
        null,
        sellerTradeName,
        sellerGstin,
        sellerAddress,
        sellerPhone,
        0,
        timestamp,
        timestamp,
      ]
    );

    // 4.3. Insert line items & decrement stock
    for (const line of calculatedLines) {
      const lineItemId = Crypto.randomUUID();
      await db.runAsync(
        `INSERT INTO transaction_items (
          id, transaction_id, item_id, item_name_snapshot, hsn_code_snapshot,
          unit_cost_snapshot, unit_sold_snapshot, cgst_rate_snapshot,
          sgst_rate_snapshot, igst_rate_snapshot, quantity,
          taxable_amount, tax_total, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          lineItemId,
          transactionId,
          line.itemId,
          line.name,
          line.hsn || '0000',
          line.costPrice,
          line.sellingPrice,
          line.cgstRate,
          line.sgstRate,
          line.igstRate,
          line.qty,
          line.taxableAmount,
          line.taxTotal,
          line.lineTotal,
        ]
      );

      // Decrement stock in items table
      await db.runAsync(
        'UPDATE items SET current_stock = MAX(0, current_stock - ?), updated_at = ? WHERE id = ?',
        [line.qty, timestamp, line.itemId]
      );
    }

    for (const raw of payload.rawMaterials || []) {
      await db.runAsync(
        'UPDATE items SET current_stock = MAX(0, current_stock - ?), updated_at = ? WHERE id = ?',
        [raw.qty, timestamp, raw.itemId]
      );
    }

    if (payload.meta) {
      const metaRow = await db.getFirstAsync<{ value: string }>(
        "SELECT value FROM app_config WHERE key = 'transactions_metadata'"
      );
      const allMeta = metaRow?.value ? JSON.parse(metaRow.value) : {};
      allMeta[transactionId] = payload.meta;
      await db.runAsync("INSERT OR REPLACE INTO app_config (key, value) VALUES ('transactions_metadata', ?)", [
        JSON.stringify(allMeta),
      ]);
    }

    // 4.4. Ledger debit if Khata credit extended
    if (payload.khataAdded > 0 && payload.customerId && payload.customerId !== 'cust-walkin') {
      const ledgerEntryId = Crypto.randomUUID();
      await db.runAsync(
        `INSERT INTO ledger_entries (
          id, contact_id, transaction_id, account_category, entry_type,
          amount, receipt_image_path, notes, is_deleted, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ledgerEntryId,
          payload.customerId,
          transactionId,
          'RECEIVABLE',
          'DEBIT',
          payload.khataAdded,
          null,
          `Khata sale against invoice ${officialInvoiceNum}`,
          0,
          timestamp,
        ]
      );
    }

    // 4.5. Append transaction payload to sync_outbox
    const syncId = Crypto.randomUUID();
    await db.runAsync(
      `INSERT INTO sync_outbox (
        mutation_id, table_name, record_id, action, payload, created_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        syncId,
        'transactions',
        transactionId,
        'INSERT',
        JSON.stringify({
          transactionId,
          invoiceNumber: officialInvoiceNum,
          netPayable,
          customerId: payload.customerId,
          mode: payload.mode,
          cashPaid: payload.cashPaid,
          upiPaid: payload.upiPaid,
          khataAdded: payload.khataAdded,
          upiRef: payload.upiRef,
          itemsCount: payload.items.length,
          timestamp,
        }),
        timestamp,
        'PENDING',
      ]
    );
  });

  return {
    transactionId,
    invoiceNumber: officialInvoiceNum,
    netPayable,
  };
}
