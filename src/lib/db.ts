import * as SQLite from 'expo-sqlite';
import { runDataFixes } from './dataFixes';
import * as Crypto from 'expo-crypto';

/**
 * UUIDv4 generator using cryptographic entropy from expo-crypto
 */
export const generateUUID = (): string => Crypto.randomUUID();

/**
 * SQLite Schema Interfaces
 */
export interface AppConfigRow {
  key: string;
  value: string;
}

export interface ItemRow {
  id: string;
  name: string;
  sku: string;
  barcode?: string | null;
  hsn_code: string;
  item_type: string;
  unit: string;
  cost_price: number; // in integer paise (₹ * 100)
  selling_price: number; // in integer paise (₹ * 100)
  cgst_rate: number; // in basis points (e.g. 900 = 9%)
  sgst_rate: number; // in basis points (e.g. 900 = 9%)
  igst_rate: number; // in basis points (e.g. 1800 = 18%)
  current_stock: number;
  reorder_level: number;
  image_path?: string | null;
  is_active: number;
  is_deleted: number;
  created_at: number;
  updated_at: number;
}

export interface BillOfMaterialRow {
  id: string;
  parent_item_id: string;
  raw_item_id: string;
  quantity_required: number;
  created_at: number;
}

export interface ContactRow {
  id: string;
  type: 'CUSTOMER' | 'SUPPLIER' | string;
  name: string;
  phone: string;
  gstin?: string | null;
  credit_limit: number; // in integer paise
  is_active: number;
  is_deleted: number;
  created_at: number;
  updated_at: number;
}

export interface InvoiceSequenceRow {
  financial_year: string;
  prefix: string;
  last_sequence_number: number;
}

export interface TransactionRow {
  id: string;
  invoice_number: string;
  financial_year: string;
  contact_id?: string | null;
  transaction_type: string;
  total_amount: number; // in integer paise
  tax_amount: number; // in integer paise
  net_payable: number; // in integer paise
  payment_mode: string;
  cash_paid: number;
  upi_paid: number;
  khata_added: number;
  upi_reference?: string | null;
  print_status: string;
  status: string;
  receipt_image_path?: string | null;
  seller_trade_name_snapshot?: string | null;
  seller_gstin_snapshot?: string | null;
  seller_address_snapshot?: string | null;
  seller_phone_snapshot?: string | null;
  /** The bill, when this is a return */
  return_of?: string | null;
  is_deleted: number;
  created_at: number;
  updated_at: number;
}

export interface TransactionItemRow {
  id: string;
  transaction_id: string;
  item_id: string;
  item_name_snapshot: string;
  hsn_code_snapshot: string;
  unit_cost_snapshot: number;
  unit_sold_snapshot: number;
  cgst_rate_snapshot: number;
  sgst_rate_snapshot: number;
  igst_rate_snapshot: number;
  quantity: number;
  taxable_amount: number;
  tax_total: number;
  line_total: number;
  /** The bill line, when this is a return */
  return_of?: string | null;
}

export interface LedgerEntryRow {
  id: string;
  contact_id?: string | null;
  transaction_id?: string | null;
  account_category: string;
  entry_type: string;
  amount: number;
  receipt_image_path?: string | null;
  notes?: string | null;
  is_deleted: number;
  created_at: number;
}

export interface CashShiftRow {
  id: string;
  opened_at: number;
  closed_at?: number | null;
  opening_float: number;
  expected_cash: number;
  actual_cash?: number | null;
  variance?: number | null;
  status: 'OPEN' | 'CLOSED' | string;
}

export interface AuditEventRow {
  id: string;
  event_type: string;
  payload: string;
  created_at: number;
}

export interface SyncOutboxRow {
  mutation_id: string;
  table_name: string;
  record_id: string;
  action: string;
  payload: string;
  created_at: number;
  sync_status: 'PENDING' | 'SYNCED' | 'FAILED' | string;
}

export interface StaffRow {
  id: string;
  name: string;
  phone: string;
  role: string;
  salary_type: 'MONTHLY' | 'DAILY' | string;
  base_salary: number; // in paise
  is_active: number;
  created_at: number;
}

export interface StaffAttendanceRow {
  id: string;
  staff_id: string;
  date: string; // YYYY-MM-DD
  status: 'PRESENT' | 'HALF_DAY' | 'ABSENT' | string;
}

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Returns the open SQLite database connection instance.
 */
export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbInstance) {
    dbInstance = await SQLite.openDatabaseAsync('optistore.db');
  }
  return dbInstance;
}

/**
 * Initializes WAL mode, foreign keys, and DDL schema for all 11 core tables.
 * Guaranteed idempotent and protected against concurrent execution via singleton lock.
 */
export async function initDatabaseSchema(): Promise<SQLite.SQLiteDatabase> {
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const db = await getDatabase();

    // Enable Write-Ahead Logging (WAL) and enforce foreign key constraints
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
    `);

    // Verify journal mode
    const pragmaResult = await db.getFirstAsync<{ journal_mode: string }>('PRAGMA journal_mode;');
    console.log(`[SQLite] Initialized with journal_mode=${pragmaResult?.journal_mode || 'unknown'}`);

    // Execute DDL Statements inside an atomic transaction block
    await db.withTransactionAsync(async () => {
      // 1. app_config
      await db.execAsync(`
      CREATE TABLE IF NOT EXISTS app_config (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);

      // 2. items
      await db.execAsync(`
      CREATE TABLE IF NOT EXISTS items (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        sku TEXT UNIQUE NOT NULL,
        barcode TEXT,
        hsn_code TEXT DEFAULT '0000',
        item_type TEXT NOT NULL,
        unit TEXT DEFAULT 'PCS',
        cost_price INTEGER NOT NULL,
        selling_price INTEGER NOT NULL,
        cgst_rate INTEGER DEFAULT 900,
        sgst_rate INTEGER DEFAULT 900,
        igst_rate INTEGER DEFAULT 1800,
        current_stock REAL DEFAULT 0,
        reorder_level REAL DEFAULT 5,
        image_path TEXT,
        is_active INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_items_sku ON items(sku);
      CREATE INDEX IF NOT EXISTS idx_items_barcode ON items(barcode);
    `);

      // 3. bill_of_materials
      await db.execAsync(`
      CREATE TABLE IF NOT EXISTS bill_of_materials (
        id TEXT PRIMARY KEY,
        parent_item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
        raw_item_id TEXT NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
        quantity_required REAL NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_bom_parent ON bill_of_materials(parent_item_id);
    `);

      // 4. contacts
      await db.execAsync(`
      CREATE TABLE IF NOT EXISTS contacts (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        gstin TEXT,
        credit_limit INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_contacts_phone ON contacts(phone);
      CREATE INDEX IF NOT EXISTS idx_contacts_type ON contacts(type);
    `);

      // 5. invoice_sequences
      await db.execAsync(`
      CREATE TABLE IF NOT EXISTS invoice_sequences (
        financial_year TEXT PRIMARY KEY,
        prefix TEXT NOT NULL,
        last_sequence_number INTEGER NOT NULL
      );
    `);

      // 6. transactions
      await db.execAsync(`
      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        invoice_number TEXT UNIQUE NOT NULL,
        financial_year TEXT NOT NULL,
        contact_id TEXT,
        transaction_type TEXT NOT NULL,
        total_amount INTEGER NOT NULL,
        tax_amount INTEGER NOT NULL,
        net_payable INTEGER NOT NULL,
        payment_mode TEXT NOT NULL,
        cash_paid INTEGER DEFAULT 0,
        upi_paid INTEGER DEFAULT 0,
        khata_added INTEGER DEFAULT 0,
        upi_reference TEXT,
        print_status TEXT DEFAULT 'PENDING_PRINT',
        status TEXT DEFAULT 'COMPLETED',
        receipt_image_path TEXT,
        seller_trade_name_snapshot TEXT,
        seller_gstin_snapshot TEXT,
        seller_address_snapshot TEXT,
        seller_phone_snapshot TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_transactions_invoice_num ON transactions(invoice_number);
      CREATE INDEX IF NOT EXISTS idx_transactions_contact ON transactions(contact_id);
      CREATE INDEX IF NOT EXISTS idx_transactions_created ON transactions(created_at);
    `);

      // 7. transaction_items
      await db.execAsync(`
      CREATE TABLE IF NOT EXISTS transaction_items (
        id TEXT PRIMARY KEY,
        transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
        item_id TEXT NOT NULL,
        item_name_snapshot TEXT NOT NULL,
        hsn_code_snapshot TEXT NOT NULL,
        unit_cost_snapshot INTEGER NOT NULL,
        unit_sold_snapshot INTEGER NOT NULL,
        cgst_rate_snapshot INTEGER NOT NULL,
        sgst_rate_snapshot INTEGER NOT NULL,
        igst_rate_snapshot INTEGER NOT NULL,
        quantity REAL NOT NULL,
        taxable_amount INTEGER NOT NULL,
        tax_total INTEGER NOT NULL,
        line_total INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_trans_items_tx ON transaction_items(transaction_id);
    `);

      // 8. ledger_entries
      await db.execAsync(`
      CREATE TABLE IF NOT EXISTS ledger_entries (
        id TEXT PRIMARY KEY,
        contact_id TEXT REFERENCES contacts(id),
        transaction_id TEXT,
        account_category TEXT NOT NULL,
        entry_type TEXT NOT NULL,
        amount INTEGER NOT NULL,
        receipt_image_path TEXT,
        notes TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_ledger_contact ON ledger_entries(contact_id);
      CREATE INDEX IF NOT EXISTS idx_ledger_contact_active ON ledger_entries(contact_id, is_deleted, entry_type, amount);
    `);

      // 9. cash_shifts
      await db.execAsync(`
      CREATE TABLE IF NOT EXISTS cash_shifts (
        id TEXT PRIMARY KEY,
        opened_at INTEGER NOT NULL,
        closed_at INTEGER,
        opening_float INTEGER NOT NULL,
        expected_cash INTEGER NOT NULL,
        actual_cash INTEGER,
        variance INTEGER,
        status TEXT DEFAULT 'OPEN'
      );
    `);

      // 10. audit_events
      await db.execAsync(`
      CREATE TABLE IF NOT EXISTS audit_events (
        id TEXT PRIMARY KEY,
        event_type TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
    `);

      // 11. sync_outbox
      await db.execAsync(`
      CREATE TABLE IF NOT EXISTS sync_outbox (
        mutation_id TEXT PRIMARY KEY,
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        action TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        sync_status TEXT DEFAULT 'PENDING'
      );
      CREATE INDEX IF NOT EXISTS idx_sync_outbox_status ON sync_outbox(sync_status);
    `);

      // 12. staff
      await db.execAsync(`
      CREATE TABLE IF NOT EXISTS staff (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        role TEXT NOT NULL,
        salary_type TEXT NOT NULL,
        base_salary INTEGER NOT NULL,
        is_active INTEGER DEFAULT 1,
        created_at INTEGER NOT NULL
      );
    `);

      // 13. staff_attendance
      await db.execAsync(`
      CREATE TABLE IF NOT EXISTS staff_attendance (
        id TEXT PRIMARY KEY,
        staff_id TEXT NOT NULL REFERENCES staff(id),
        date TEXT NOT NULL,
        status TEXT NOT NULL,
        UNIQUE(staff_id, date)
      );
      CREATE INDEX IF NOT EXISTS idx_attendance_date ON staff_attendance(date);
    `);

      // 13b. Store Assistant chats
      await db.execAsync(`
      CREATE TABLE IF NOT EXISTS assistant_chats (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        entries TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `);

      // Seed default invoice sequence for FY 2026-2027 if absent
      const currentFY = getCurrentFinancialYear();
      const existingSeq = await db.getFirstAsync<InvoiceSequenceRow>(
        'SELECT financial_year FROM invoice_sequences WHERE financial_year = ?',
        [currentFY],
      );

      if (!existingSeq) {
        await db.runAsync(
          'INSERT INTO invoice_sequences (financial_year, prefix, last_sequence_number) VALUES (?, ?, ?)',
          [currentFY, `INV-${currentFY.slice(0, 4)}-`, 0],
        );
      }

      // 14. Idempotent migration: seller snapshot columns on transactions (CGST Rule 46)
      try {
        const txColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(transactions);');
        const colNames = txColumns.map((c) => c.name);
        if (!colNames.includes('seller_trade_name_snapshot')) {
          await db.execAsync('ALTER TABLE transactions ADD COLUMN seller_trade_name_snapshot TEXT;');
        }
        if (!colNames.includes('seller_gstin_snapshot')) {
          await db.execAsync('ALTER TABLE transactions ADD COLUMN seller_gstin_snapshot TEXT;');
        }
        if (!colNames.includes('seller_address_snapshot')) {
          await db.execAsync('ALTER TABLE transactions ADD COLUMN seller_address_snapshot TEXT;');
        }
        if (!colNames.includes('seller_phone_snapshot')) {
          await db.execAsync('ALTER TABLE transactions ADD COLUMN seller_phone_snapshot TEXT;');
        }
      } catch (migErr) {
        console.warn('[SQLite] Seller snapshot column migration notice:', migErr);
      }

      // 14b. The bill, or bill line, that a returned item came from
      for (const table of ['transactions', 'transaction_items']) {
        const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table});`);
        if (!columns.some((c) => c.name === 'return_of')) {
          await db.execAsync(`ALTER TABLE ${table} ADD COLUMN return_of TEXT;`);
        }
      }

      // 14c. Which assistant a chat belongs to
      const chatColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(assistant_chats);');
      if (!chatColumns.some((c) => c.name === 'assistant')) {
        await db.execAsync("ALTER TABLE assistant_chats ADD COLUMN assistant TEXT NOT NULL DEFAULT 'store';");
      }

      // 15. How an entry was paid, and which staff member it was for (staff are not in contacts)
      const ledgerColumns = (await db.getAllAsync<{ name: string }>('PRAGMA table_info(ledger_entries);')).map(
        (c) => c.name,
      );
      if (!ledgerColumns.includes('payment_mode')) {
        await db.execAsync('ALTER TABLE ledger_entries ADD COLUMN payment_mode TEXT;');
      }
      if (!ledgerColumns.includes('staff_id')) {
        await db.execAsync('ALTER TABLE ledger_entries ADD COLUMN staff_id TEXT;');
      }
      // Which month (YYYY-MM) a salary payment is for. Empty means the month it was paid in.
      if (!ledgerColumns.includes('salary_month')) {
        await db.execAsync('ALTER TABLE ledger_entries ADD COLUMN salary_month TEXT;');
      }
    });

    await runDataFixes(db);

    return db;
  })();
  // Try Again must start over, not get the same failure back
  initPromise.catch(() => (initPromise = null));

  return initPromise;
}

/**
 * Calculates Indian Financial Year string (e.g., "2026-2027")
 */
export function getCurrentFinancialYear(now: Date = new Date()): string {
  const month = now.getMonth(); // 0 = Jan, 2 = Mar, 3 = Apr
  const year = now.getFullYear();
  if (month >= 3) {
    return `${year}-${year + 1}`;
  }
  return `${year - 1}-${year}`;
}

/**
 * Increments and retrieves the next sequential invoice number within an atomic transaction.
 */
export async function getNextInvoiceNumber(prefix = 'INV-2026-'): Promise<string> {
  const db = await getDatabase();
  const fy = getCurrentFinancialYear();

  let nextNum = 1;

  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<InvoiceSequenceRow>(
      'SELECT last_sequence_number FROM invoice_sequences WHERE financial_year = ?',
      [fy],
    );

    if (row) {
      nextNum = row.last_sequence_number + 1;
      await db.runAsync('UPDATE invoice_sequences SET last_sequence_number = ? WHERE financial_year = ?', [
        nextNum,
        fy,
      ]);
    } else {
      await db.runAsync(
        'INSERT INTO invoice_sequences (financial_year, prefix, last_sequence_number) VALUES (?, ?, ?)',
        [fy, prefix, 1],
      );
    }
  });

  return `${prefix}${String(nextNum).padStart(3, '0')}`;
}

/**
 * App Config Helpers
 */
export async function getConfigValue(key: string): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<AppConfigRow>('SELECT value FROM app_config WHERE key = ?', [key]);
  return row ? row.value : null;
}

export async function setConfigValue(key: string, value: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('INSERT OR REPLACE INTO app_config (key, value) VALUES (?, ?)', [key, value]);
}

/** Saves them all, or none when one fails */
export async function setConfigValues(values: Record<string, string>): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    for (const [key, value] of Object.entries(values)) await setConfigValue(key, value);
  });
}

/**
 * Appends an audit event to the audit_events table.
 */
export async function logAuditEvent(eventType: string, payload: Record<string, any> | string): Promise<void> {
  try {
    const db = await getDatabase();
    const strPayload = typeof payload === 'string' ? payload : JSON.stringify(payload);
    await db.runAsync('INSERT INTO audit_events (id, event_type, payload, created_at) VALUES (?, ?, ?, ?)', [
      generateUUID(),
      eventType,
      strPayload,
      Date.now(),
    ]);
  } catch (err) {
    console.warn('[SQLite] Failed to log audit event:', err);
  }
}

/**
 * Records an entry into the sync_outbox queue.
 */
export async function recordSyncOutbox(
  tableName: string,
  recordId: string,
  action: 'INSERT' | 'UPDATE' | 'DELETE',
  payload: Record<string, any>,
): Promise<void> {
  try {
    const db = await getDatabase();
    await db.runAsync(
      'INSERT INTO sync_outbox (mutation_id, table_name, record_id, action, payload, created_at, sync_status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [generateUUID(), tableName, recordId, action, JSON.stringify(payload), Date.now(), 'PENDING'],
    );
  } catch (err) {
    console.warn('[SQLite] Failed to write sync_outbox:', err);
  }
}
