import { TEST_TOOLS_ALLOWED } from '../devTools/flags';
import { TERMS_VERSION } from './terms';
import { addPracticeHistory } from '../devTools/practiceData';
import React, { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { useStore } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { resetSession } from '../stores/resource';
import { createFields } from '../stores/useFields';
import type { TaxSplit } from './taxEngine';
import { resolveAtomicBOM, checkProductionFeasibility } from './bomEngine';
import {
  getBusinessConfig,
  type BusinessTypeId,
  type BusinessCapabilityConfig,
  type AppFeatureFlags,
  DEFAULT_FEATURE_FLAGS,
} from './businessConfig';
import { SAMPLE_DATA_BY_MODEL } from './modelSampleData';
import { getStorageItem, clearAllStorage, STORAGE_KEYS } from './storage';
import { getThemeColors, type ThemeMode, type ThemeColors } from '../styles/global';
import {
  checkPassword,
  checkRecoveryCode,
  ACCOUNT_KEY,
  getLocalAccount,
  saveLocalAccount,
  UNSAVED_CODE,
  updateLocalAccountDetails,
} from './localAccount';
import { customAlert as Alert } from './customAlert';
import { purgeOrphanMediaFiles } from './mediaEngine';
import { localDateString } from './utils';
import { loadAiSettings } from './aiSettings';
import { clearBillDraft } from './billDraft';
import { suggestBillPrefix } from './billNumber';
import { closeShiftUncounted } from './drawer';
import { saveReturn, type ReturnRequest } from './returnEngine';
import { cancelUnpaidBill, payUnpaidInCash } from './unpaidBill';
import { getContactBalances } from './khataEngine';
import { type PrinterConfig, DEFAULT_PRINTER_CONFIG } from './printerEngine';
import { languageStore } from './translate';
import { type AppLanguage, type Translations, TRANSLATIONS } from './i18n';
import {
  getDatabase,
  initDatabaseSchema,
  generateUUID,
  getConfigValue,
  setConfigValue,
  setConfigValues,
  logAuditEvent,
  recordSyncOutbox,
  getCurrentFinancialYear,
  type ItemRow,
  type ContactRow,
  type TransactionRow,
  type TransactionItemRow,
  type BillOfMaterialRow,
} from './db';

export type ItemType = 'trading_good' | 'manufactured' | 'raw_material';

export interface BOMItem {
  componentProductId: string;
  quantity: number;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  costPrice: number;
  sellingPrice: number;
  stockQuantity: number;
  reorderLevel: number;
  supplierId: string;
  supplierName: string;
  barcode?: string;
  description?: string;
  itemType?: ItemType;
  wholesalePrice?: number;
  wholesaleMinQty?: number;
  unit?: string;
  bom?: BOMItem[];
  imageUrl?: string;
  hsnCode?: string;
  cgstRate?: number;
  sgstRate?: number;
  igstRate?: number;
}

export interface Supplier {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  category: string;
  status: 'Active' | 'Inactive';
  totalOrders: number;
}

export type CustomerTier = 'Standard' | 'VIP' | 'Wholesale_Distributor';

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  status: 'Active' | 'VIP' | 'Inactive';
  totalSpent: number;
  totalOrders: number;
  tier?: CustomerTier;
  gstin?: string;
  stateCode?: string;
  creditLimit?: number;
  currentBalance?: number;
}

export interface InvoiceItem {
  productId: string;
  name: string;
  sku: string;
  hsnCode?: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  returnedQuantity?: number;
  total: number;
  unit?: string;
  isWholesaleApplied?: boolean;
}

export type InvoiceStatus = 'Paid' | 'Pending' | 'Partially Returned' | 'Returned' | 'Cancelled';
export type SalesChannel = 'retail' | 'wholesale';

export interface B2BDetails {
  buyerGstin?: string;
  stateCode?: string;
  companyName?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  customerAddress?: string;
  date: string;
  items: InvoiceItem[];
  subtotal: number;
  tax: number;
  discount: number;
  discountType?: 'flat' | 'percentage';
  discountValue?: number;
  totalAmount: number;
  status: InvoiceStatus;
  /** Part of the bill put on udhar, less what was returned, in rupees */
  khataAmount?: number;
  wasUdhar?: boolean;
  /** Given back for returned items, in rupees */
  refundedAmount?: number;
  creditNotes?: Invoice[];
  /** On a credit note, the number of the bill it belongs to */
  returnOf?: string;
  paymentMethod: 'Cash' | 'Credit Card' | 'Bank Transfer' | 'UPI' | 'Khata' | 'Split Payment';
  channel?: SalesChannel;
  invoiceType?: 'tax-invoice' | 'standard-bill';
  b2bDetails?: B2BDetails;
  taxSplit?: TaxSplit;
  sellerTradeName?: string;
  sellerGstin?: string;
  sellerAddress?: string;
  sellerPhone?: string;
}

export interface BusinessProfile {
  legalName: string;
  tradeName: string;
  gstin: string;
  pan: string;
  stateCode: string;
  stateName: string;
  address: string;
  phone: string;
  email: string;
  businessType: string;
  logoUrl?: string;
  tagline?: string;
  website?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  upiId?: string;
  /** Start of every bill number, such as CE in CE/26-27/0001 */
  invoicePrefix?: string;
  /** Printed at the end of receipts. Empty prints nothing; never set prints DEFAULT_RETURN_POLICY. */
  returnPolicy?: string;
  invoiceTerms?: string;
  invoiceFooterNotes?: string;
  authorizedSignatory?: string;
  applicableGstRates?: number[];
  defaultGstRate?: number;
}

export const DEFAULT_BUSINESS_PROFILE: BusinessProfile = {
  tradeName: 'OptiStore Counter',
  legalName: 'Retail Merchant Store',
  tagline: 'Inventory & Billing Management',
  logoUrl: '',
  address: '',
  phone: '',
  email: '',
  website: '',
  gstin: '',
  pan: '',
  stateCode: '27',
  stateName: 'Maharashtra',
  bankName: '',
  bankAccountNumber: '',
  bankIfsc: '',
  upiId: '',
  invoiceTerms: '1. Goods once sold are non-refundable.\n2. Subject to local jurisdiction.',
  invoiceFooterNotes: 'Thank you for shopping with us!',
  authorizedSignatory: 'Authorized Signatory',
  businessType: 'retail-wholesale',
  applicableGstRates: [0, 5, 12, 18, 28],
  defaultGstRate: 18,
};

export interface AppStore {
  products: Product[];
  suppliers: Supplier[];
  customers: Customer[];
  invoices: Invoice[];
  businessProfile: BusinessProfile;
  businessType: BusinessTypeId;
  businessConfig: BusinessCapabilityConfig;
  featureFlags: AppFeatureFlags;
  themeMode: ThemeMode;
  colors: ThemeColors;
  isLoaded: boolean;
  /** The saved data could not be read when the app opened */
  startFailed: boolean;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  t: Translations;

  // Navigation State
  activeTab: PrimaryTab;
  setActiveTab: (tab: PrimaryTab) => void;

  // Auth State & Handlers
  isAuthenticated: boolean;
  userSession: UserSession | null;
  login: (email: string, password: string) => Promise<void>;
  /** These, like sign up, give a new recovery code in `unsavedCode` */
  resetPassword: (email: string, recoveryCode: string, newPassword: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  /** The recovery code to show, until the owner says it is saved */
  unsavedCode: string;
  recoveryCodeSaved: () => Promise<void>;
  logout: () => Promise<void>;
  /** Enters without a password. Only in development and preview builds. */
  startTestSession: () => Promise<void>;
  signup: (email: string, name: string, storeName: string, password: string) => Promise<void>;
  updateUserDetails: (details: Pick<UserSession, 'name' | 'role' | 'avatar'>) => Promise<void>;
  /** This phone has an account to log in to. It can only hold one. */
  hasAccount: boolean;
  /** There is already a store on this phone, such as one from a backup */
  hasStore: boolean;
  /** True from sign up until the store setup is finished, even if the app is closed in between */
  needsSetup: boolean;
  finishSetup: (type: BusinessTypeId, flags: AppFeatureFlags, details: Partial<BusinessProfile>) => Promise<void>;
  /** Shows Account > Testing. Has no effect in store builds. */
  testToolsOn: boolean;
  setTestToolsOn: (on: boolean) => Promise<void>;
  /** Low stock, unpaid UPI bills and backup in the phone's status bar */
  phoneAlertsOn: boolean;
  setPhoneAlertsOn: (on: boolean) => Promise<void>;

  // Theme & Model
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  setBusinessType: (type: BusinessTypeId) => Promise<void>;
  /** Sample products and contacts, with past bills, expenses and staff */
  loadSampleStore: (modelId: BusinessTypeId) => Promise<void>;
  clearAllData: () => Promise<void>;

  // Feature Flags
  toggleFeatureFlag: (key: keyof AppFeatureFlags, value: boolean) => Promise<void>;

  // Actions (Pessimistic write-ordering: returns Promise)
  addProduct: (product: Omit<Product, 'id'>) => Promise<Product>;
  updateProduct: (id: string, product: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;

  addSupplier: (supplier: Omit<Supplier, 'id' | 'totalOrders'>) => Promise<Supplier>;
  updateSupplier: (id: string, supplier: Partial<Supplier>) => Promise<void>;
  deleteSupplier: (id: string) => Promise<void>;

  addCustomer: (customer: Omit<Customer, 'id' | 'totalSpent' | 'totalOrders'>) => Promise<Customer>;
  updateCustomer: (id: string, customer: Partial<Customer>) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;

  adjustStock: (productId: string, delta: number) => Promise<void>;
  executeProductionRun: (finishedProductId: string, batchQty: number) => Promise<{ success: boolean; message: string }>;

  createInvoice: (invoiceData: Omit<Invoice, 'id' | 'invoiceNumber' | 'date'> & { date?: string }) => Promise<Invoice>;
  updateInvoiceStatus: (id: string, status: InvoiceStatus) => Promise<void>;
  /** The UPI money never came and the customer paid cash instead */
  payBillInCash: (id: string) => Promise<{ paidPaise: number }>;
  /** Only for a bill still waiting for UPI */
  cancelBill: (id: string) => Promise<{ cashBackPaise: number }>;
  returnItems: (request: ReturnRequest) => Promise<{ noteNumber: string; refundPaise: number }>;

  updateBusinessProfile: (profile: Partial<BusinessProfile>) => Promise<void>;
  reloadFromDatabase: () => Promise<void>;
  /** Use after a save. It never fails, as what was saved must not be called a failure and done twice. */
  /** Shows what was just saved, and never fails. Give the changed bills, or [] for none, and old bills are not read again. */
  refreshAfterSave: (billIds?: string[]) => Promise<void>;
  /** Reads everything when the app opens, and again from Try Again */
  openStore: () => Promise<void>;
  /** After a backup or copy took the place of all data: nothing read before it may stay on the screen */
  reopenStore: () => Promise<void>;
  printerConfig: PrinterConfig;
  updatePrinterConfig: (config: Partial<PrinterConfig>) => Promise<void>;
}

export interface UserSession {
  name: string;
  email: string;
  role: string;
  /** Profile photo, or the id of a ready-made picture */
  avatar?: string;
}

function groupBy<T>(rows: T[], keyOf: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const group = groups.get(keyOf(row));
    if (group) group.push(row);
    else groups.set(keyOf(row), [row]);
  }
  return groups;
}

/** The pages in the corner menu */
export type PrimaryTab = 'Home' | 'POS' | 'Inventory' | 'Khata' | 'Register' | 'Payroll' | 'Accounting' | 'Analytics';

/** How the checkout saves a payment, and how bills show it */
const PAYMENT_NAMES: Record<string, Invoice['paymentMethod']> = {
  CASH: 'Cash',
  UPI: 'UPI',
  KHATA: 'Khata',
  SPLIT: 'Split Payment',
};

/**
 * Metadata pack helper for storing extra Product fields in items.image_path column
 */
function packItemMetadata(p: Partial<Product>): string {
  const meta = {
    category: p.category || 'General',
    supplierId: p.supplierId || '',
    supplierName: p.supplierName || '',
    wholesalePrice: p.wholesalePrice,
    wholesaleMinQty: p.wholesaleMinQty,
    description: p.description || '',
    imageUrl: p.imageUrl || '',
  };
  return `meta:${JSON.stringify(meta)}`;
}

function unpackItemMetadata(imagePath?: string | null): {
  category: string;
  supplierId: string;
  supplierName: string;
  wholesalePrice?: number;
  wholesaleMinQty?: number;
  description?: string;
  imageUrl?: string;
} {
  const defaultRes = {
    category: 'General',
    supplierId: '',
    supplierName: '',
    description: '',
    imageUrl: '',
  };
  if (!imagePath || !imagePath.startsWith('meta:')) {
    return defaultRes;
  }
  try {
    const parsed = JSON.parse(imagePath.slice(5));
    return { ...defaultRes, ...parsed };
  } catch {
    return defaultRes;
  }
}
interface AppFields {
  isLoaded: boolean;
  startFailed: boolean;
  unsavedCode: string;
  products: Product[];
  suppliers: Supplier[];
  customers: Customer[];
  invoices: Invoice[];
  businessProfile: BusinessProfile;
  businessType: BusinessTypeId;
  themeMode: ThemeMode;
  printerConfig: PrinterConfig;
  isAuthenticated: boolean;
  hasAccount: boolean;
  hasStore: boolean;
  needsSetup: boolean;
  testToolsOn: boolean;
  phoneAlertsOn: boolean;
  userSession: UserSession | null;
  activeTab: PrimaryTab;
  featureFlags: AppFeatureFlags;
  language: AppLanguage;
  /** The phone's own light or dark setting, which the 'system' theme follows */
  systemScheme: ReturnType<typeof useColorScheme> | null;
}

/** Everything the whole app shares. SQLite owns the records, and this is the copy on the screen. */
const app = createFields<AppFields>({
  isLoaded: false,
  startFailed: false,
  unsavedCode: '',
  products: [],
  suppliers: [],
  customers: [],
  invoices: [],
  businessProfile: DEFAULT_BUSINESS_PROFILE,
  businessType: 'retail-wholesale',
  themeMode: 'system',
  printerConfig: DEFAULT_PRINTER_CONFIG,
  isAuthenticated: false,
  hasAccount: false,
  hasStore: false,
  needsSetup: false,
  testToolsOn: false,
  phoneAlertsOn: true,
  userSession: null,
  activeTab: 'Home',
  featureFlags: DEFAULT_FEATURE_FLAGS,
  language: 'en_simple',
  systemScheme: null,
});
const set = app.setters;
app.store.subscribe(({ language }, before) => {
  if (language !== before.language) languageStore.setState({ language });
});

let foundDamage = false;
/** Set when a save could not be shown, so the next one reads everything */
let needsFullRead = false;
/** Details kept as one text for the whole shop. A damaged one is put aside, so the rest of the shop still opens. */
const readDetails = async (
  key: 'contacts_metadata' | 'transactions_metadata' | 'business_profile',
): Promise<Record<string, any>> => {
  const raw = await getConfigValue(key);
  if (!raw) return {};
  try {
    const details = JSON.parse(raw);
    if (details && typeof details === 'object') return details;
  } catch {}
  console.warn(`[Store] ${key} is damaged`);
  await setConfigValues({ [`${key}_damaged`]: raw, [key]: '{}' });
  foundDamage = true;
  return {};
};

type Database = Awaited<ReturnType<typeof getDatabase>>;

const readProducts = async (db: Database): Promise<Product[]> => {
  const itemRows = await db.getAllAsync<ItemRow>(
    'SELECT * FROM items WHERE is_deleted = 0 AND is_active = 1 ORDER BY created_at DESC',
  );

  let bomRows: BillOfMaterialRow[] = [];
  if (itemRows.length > 0) {
    bomRows = await db.getAllAsync<BillOfMaterialRow>('SELECT * FROM bill_of_materials');
  }

  const recipes = groupBy(bomRows, (b) => b.parent_item_id);

  return itemRows.map((row) => {
    const extraMeta = unpackItemMetadata(row.image_path);
    const boms: BOMItem[] = (recipes.get(row.id) || []).map((b) => ({
      componentProductId: b.raw_item_id,
      quantity: b.quantity_required,
    }));

    return {
      id: row.id,
      name: row.name,
      sku: row.sku,
      category: extraMeta.category,
      costPrice: row.cost_price / 100,
      sellingPrice: row.selling_price / 100,
      stockQuantity: row.current_stock,
      reorderLevel: row.reorder_level,
      supplierId: extraMeta.supplierId,
      supplierName: extraMeta.supplierName,
      barcode: row.barcode || undefined,
      description: extraMeta.description,
      itemType: (row.item_type as ItemType) || 'trading_good',
      wholesalePrice: extraMeta.wholesalePrice,
      wholesaleMinQty: extraMeta.wholesaleMinQty,
      unit: row.unit || 'pcs',
      bom: boms,
      imageUrl:
        extraMeta.imageUrl || (row.image_path && !row.image_path.startsWith('meta:') ? row.image_path : undefined),
      hsnCode: row.hsn_code || '0000',
      cgstRate: row.cgst_rate,
      sgstRate: row.sgst_rate,
      igstRate: row.igst_rate,
    };
  });
};

const readContacts = async (db: Database): Promise<{ customers: Customer[]; suppliers: Supplier[] }> => {
  const contactRows = await db.getAllAsync<ContactRow>(
    'SELECT * FROM contacts WHERE is_deleted = 0 ORDER BY created_at DESC',
  );

  const contactMeta = await readDetails('contacts_metadata');

  // Worked out from the saved bills and Khata entries, so these can never fall behind
  const salesByCustomer = new Map(
    (
      await db.getAllAsync<{ contact_id: string; bills: number; paise: number }>(
        `SELECT contact_id, SUM(transaction_type = 'SALE') AS bills, SUM(net_payable) AS paise FROM transactions
         WHERE transaction_type IN ('SALE', 'RETURN') AND status IN ('COMPLETED', 'Paid') AND is_deleted = 0
         GROUP BY contact_id`,
      )
    ).map((row) => [row.contact_id, row]),
  );
  const dues = new Map((await getContactBalances(db, 'CUSTOMER')).map((b) => [b.id, b.calculatedBalance]));

  const mappedCustomers: Customer[] = [];
  const mappedSuppliers: Supplier[] = [];

  for (const c of contactRows) {
    const meta = contactMeta[c.id] || {};
    if (c.type === 'SUPPLIER') {
      mappedSuppliers.push({
        id: c.id,
        name: c.name,
        company: meta.company || c.name,
        email: meta.email || '',
        phone: c.phone,
        address: meta.address || '',
        category: meta.category || 'General',
        status: c.is_active ? 'Active' : 'Inactive',
        totalOrders: meta.totalOrders || 0,
      });
    } else {
      mappedCustomers.push({
        id: c.id,
        name: c.name,
        email: meta.email || '',
        phone: c.phone,
        address: meta.address || '',
        status: meta.status || 'Active',
        totalSpent: (salesByCustomer.get(c.id)?.paise || 0) / 100,
        totalOrders: salesByCustomer.get(c.id)?.bills || 0,
        tier: meta.tier || 'Standard',
        gstin: c.gstin || '',
        stateCode: meta.stateCode || undefined,
        creditLimit: c.credit_limit / 100,
        currentBalance: (dues.get(c.id) || 0) / 100,
      });
    }
  }

  return { customers: mappedCustomers, suppliers: mappedSuppliers };
};

const BILLS = "is_deleted = 0 AND transaction_type IN ('SALE', 'RETURN')";

/** Past bills with their returns, newest first. With `ids`, only those bills. */
const readBills = async (db: Database, products: Product[], ids?: string[]) => {
  const marks = ids?.map(() => '?').join(',');
  const which = ids ? `${BILLS} AND (id IN (${marks}) OR return_of IN (${marks}))` : BILLS;
  const values = ids ? [...ids, ...ids] : [];
  const txRows = await db.getAllAsync<TransactionRow>(
    `SELECT * FROM transactions WHERE ${which} ORDER BY created_at DESC`,
    values,
  );
  const linesByBill = groupBy(
    await db.getAllAsync<TransactionItemRow>(
      `SELECT * FROM transaction_items WHERE transaction_id IN (SELECT id FROM transactions WHERE ${which}) ORDER BY rowid`,
      values,
    ),
    (line) => line.transaction_id,
  );
  const productById = new Map(products.map((p) => [p.id, p]));

  // One text holds the details of every bill, so a short read takes only its own part out of it
  const txMeta: Record<string, any> = ids
    ? Object.fromEntries(
        (
          await db.getAllAsync<{ id: string; details: string | null }>(
            `SELECT t.id, json_extract(c.value, '$."' || t.id || '"') AS details
             FROM transactions t JOIN app_config c ON c.key = 'transactions_metadata' WHERE t.id IN (${marks})`,
            ids,
          )
        ).map((row) => [row.id, JSON.parse(row.details || '{}')]),
      )
    : await readDetails('transactions_metadata');

  // Includes deleted customers, so their old bills keep the name
  const contactNames = new Map(
    (await db.getAllAsync<{ id: string; name: string; phone: string }>('SELECT id, name, phone FROM contacts')).map(
      (c) => [c.id, c],
    ),
  );

  const billNumbers = new Map(txRows.map((tx) => [tx.id, tx.invoice_number]));
  const mapTransaction = (tx: TransactionRow): Invoice => {
    const items: InvoiceItem[] = (linesByBill.get(tx.id) || []).map((ti) => ({
      productId: ti.item_id,
      name: ti.item_name_snapshot,
      sku: productById.get(ti.item_id)?.sku || '',
      hsnCode: ti.hsn_code_snapshot || '0000',
      // A credit note shows what was given back, after the bill discount
      price: (tx.return_of ? ti.taxable_amount / ti.quantity : ti.unit_sold_snapshot) / 100,
      originalPrice: ti.unit_cost_snapshot / 100,
      // Returns are saved with minus amounts, and shown without the sign
      quantity: Math.abs(ti.quantity),
      // Before any bill discount, like the first print of the bill
      total: (tx.return_of ? -ti.taxable_amount : Math.round(ti.unit_sold_snapshot * ti.quantity)) / 100,
      unit: productById.get(ti.item_id)?.unit || 'pcs',
    }));

    const isReturn = tx.transaction_type === 'RETURN';
    const { discount: billDiscount, ...billMeta } = txMeta[tx.return_of || tx.id] || {};
    const meta = isReturn ? billMeta : { ...billMeta, discount: billDiscount };
    // Older bills did not save the customer's name
    const contact = contactNames.get(tx.contact_id || '');

    return {
      id: tx.id,
      invoiceNumber: tx.invoice_number,
      customerId: tx.contact_id || 'cust-walkin',
      // Older bills saved this longer name
      customerName:
        meta.customerName?.replace('Walk-in Cashier Sale', 'Walk-in Customer') || contact?.name || 'Walk-in Customer',
      customerPhone: meta.customerPhone || contact?.phone || '',
      customerEmail: meta.customerEmail || '',
      customerAddress: meta.customerAddress || '',
      date: localDateString(tx.created_at),
      items,
      subtotal: Math.abs(tx.total_amount) / 100 + (meta.discountBeforeTax ? meta.discount || 0 : 0),
      tax: Math.abs(tx.tax_amount) / 100,
      discount: meta.discount || 0,
      totalAmount: Math.abs(tx.net_payable) / 100,
      status:
        tx.status === 'PENDING_UPI'
          ? 'Pending'
          : tx.status === 'COMPLETED'
            ? 'Paid'
            : (tx.status as InvoiceStatus) || 'Paid',
      khataAmount: Math.abs(tx.khata_added || 0) / 100,
      wasUdhar: tx.khata_added > 0,
      returnOf: isReturn ? billNumbers.get(tx.return_of || '') : undefined,
      paymentMethod: PAYMENT_NAMES[tx.payment_mode] || (tx.payment_mode as Invoice['paymentMethod']) || 'UPI',
      channel: meta.channel || 'retail',
      invoiceType: meta.invoiceType || 'tax-invoice',
      b2bDetails: meta.b2bDetails,
      taxSplit: meta.taxSplit,
      sellerTradeName: tx.seller_trade_name_snapshot || undefined,
      sellerGstin: tx.seller_gstin_snapshot ?? undefined,
      sellerAddress: tx.seller_address_snapshot || undefined,
      sellerPhone: tx.seller_phone_snapshot || undefined,
    };
  };

  const notesByBill = new Map<string, Invoice[]>();
  for (const tx of txRows) {
    if (!tx.return_of) continue;
    notesByBill.set(tx.return_of, [...(notesByBill.get(tx.return_of) || []), mapTransaction(tx)]);
  }
  const invoices = txRows
    .filter((tx) => tx.transaction_type === 'SALE')
    .map((tx) => {
      const bill = mapTransaction(tx);
      const creditNotes = notesByBill.get(tx.id);
      if (!creditNotes) return bill;
      const count = (list: InvoiceItem[]) => list.reduce((sum, item) => sum + item.quantity, 0);
      const refundedAmount = creditNotes.reduce((sum, note) => sum + note.totalAmount, 0);
      const isAllBack = count(creditNotes.flatMap((note) => note.items)) >= count(bill.items) - 0.0005;
      return {
        ...bill,
        creditNotes,
        refundedAmount,
        khataAmount: Math.max(0, Math.round(((bill.khataAmount || 0) - refundedAmount) * 100) / 100),
        status: isAllBack ? ('Returned' as const) : ('Partially Returned' as const),
      };
    });

  return { invoices, savedAt: new Map(txRows.map((tx) => [tx.id, tx.created_at])) };
};

/** Reads run one after another, so a slow older one can never replace what a newer one showed */
let lastRead: Promise<unknown> = Promise.resolve();
const inTurn = <T,>(read: () => Promise<T>): Promise<T> => {
  const mine = lastRead.then(read);
  lastRead = mine.catch(() => {});
  return mine;
};

const readEverything = async () => {
  const db = await getDatabase();
  const products = await readProducts(db);
  const { customers, suppliers } = await readContacts(db);
  const { invoices } = await readBills(db, products);

  // Load App & Hardware Configurations
  const printerRaw = await getConfigValue('printer_config');
  if (printerRaw) {
    try {
      set.printerConfig((prev) => ({ ...prev, ...JSON.parse(printerRaw) }));
    } catch {}
  }
  const profile = await readDetails('business_profile');
  if (Object.keys(profile).length) set.businessProfile(profile as BusinessProfile);

  const typeRaw = await getConfigValue('business_type');
  if (typeRaw) set.businessType(typeRaw as BusinessTypeId);

  const themeRaw = await getConfigValue('theme_mode');
  if (themeRaw) set.themeMode(themeRaw as ThemeMode);

  const flagsRaw = await getConfigValue('feature_flags');
  if (flagsRaw) {
    try {
      const parsed = JSON.parse(flagsRaw);
      set.featureFlags({ ...DEFAULT_FEATURE_FLAGS, ...parsed });
    } catch {}
  }

  const langRaw = await getConfigValue('app_language');
  if (langRaw === 'hinglish' || langRaw === 'en_simple') {
    set.language(langRaw);
  }

  set.hasAccount(Boolean(await getConfigValue(ACCOUNT_KEY)));
  // Setup saves the business type. Stores from before setup have records.
  set.hasStore(Boolean(typeRaw) || [products, customers, suppliers, invoices].some((rows) => rows.length > 0));
  set.needsSetup((await getConfigValue('setup_pending')) === '1');
  set.unsavedCode((await getConfigValue(UNSAVED_CODE)) || '');
  set.testToolsOn(TEST_TOOLS_ALLOWED && (await getConfigValue('test_tools')) === '1');
  await loadAiSettings();
  set.phoneAlertsOn((await getConfigValue('phone_alerts')) !== 'off');

  const authRaw = await getConfigValue('auth_session');
  if (authRaw) {
    try {
      const parsedAuth = JSON.parse(authRaw);
      set.isAuthenticated(Boolean(parsedAuth.isAuth));
      set.userSession(parsedAuth.session || null);
    } catch {}
  }

  set.products(products);
  set.suppliers(suppliers);
  set.customers(customers);
  set.invoices(invoices);
  needsFullRead = false;

  if (foundDamage) {
    foundDamage = false;
    Alert.alert(
      'Some Details Are Damaged',
      'Your products, bills and dues are safe. Check your GSTIN and UPI ID in Store Details, and the email, address and price type of your customers. You can also restore a backup.',
    );
  }
};

const reloadFromDatabase = () => inTurn(readEverything);

/** Stock, dues and only the given bills. False when the bills on the screen cannot be trusted, so all must be read. */
const readChanges = async (ids: string[]): Promise<boolean> => {
  const db = await getDatabase();
  const products = await readProducts(db);
  const { customers, suppliers } = await readContacts(db);
  const { invoices: changed, savedAt } = ids.length
    ? await readBills(db, products, ids)
    : { invoices: [], savedAt: new Map<string, number>() };

  const shown = new Map(app.store.getState().invoices.map((bill) => [bill.id, bill]));
  const added: { bill: Invoice; place: number }[] = [];
  for (const bill of changed) {
    if (shown.has(bill.id)) {
      shown.set(bill.id, bill);
      continue;
    }
    // A bill can be given an older date, so it does not always go on top
    const newer = await db.getFirstAsync<{ count: number }>(
      "SELECT COUNT(*) AS count FROM transactions WHERE is_deleted = 0 AND transaction_type = 'SALE' AND created_at > ?",
      [savedAt.get(bill.id) || 0],
    );
    added.push({ bill, place: newer?.count || 0 });
  }
  const invoices = [...shown.values()];
  added.sort((a, b) => a.place - b.place).forEach(({ bill, place }) => invoices.splice(place, 0, bill));

  const saved = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM transactions WHERE is_deleted = 0 AND transaction_type = 'SALE'",
  );
  if (saved?.count !== invoices.length) return false;

  set.products(products);
  set.suppliers(suppliers);
  set.customers(customers);
  set.invoices(invoices);
  return true;
};

// Authentication Handlers
const startSession = async (session: UserSession) => {
  await setConfigValue('auth_session', JSON.stringify({ isAuth: true, session }));
  set.userSession(session);
  set.isAuthenticated(true);
};

const login = async (email: string, password: string) => {
  const account = await getLocalAccount();
  if (!account) {
    throw new Error('There is no account on this phone yet. Please use Sign Up.');
  }
  if (!(await checkPassword(account, email, password))) {
    throw new Error('The email or password is not correct.');
  }
  await logAuditEvent('USER_LOGIN', { email });
  await startSession({ name: account.name, email: account.email, role: account.role, avatar: account.avatar });
};

const resetPassword = async (email: string, recoveryCode: string, newPassword: string) => {
  const account = await getLocalAccount();
  if (!account) {
    throw new Error('There is no account on this phone yet. Please use Sign Up.');
  }
  if (!(await checkRecoveryCode(account, email, recoveryCode))) {
    throw new Error('The email or recovery code is not correct.');
  }
  const session = { name: account.name, email: account.email, role: account.role, avatar: account.avatar };
  set.unsavedCode(await saveLocalAccount(account, newPassword));
  await logAuditEvent('PASSWORD_RESET', { email });
  await startSession(session);
};

const changePassword = async (currentPassword: string, newPassword: string) => {
  const { userSession } = app.store.getState();
  if (!userSession) throw new Error('Please log in first.');
  const account = await getLocalAccount();
  if (account && !(await checkPassword(account, account.email, currentPassword))) {
    throw new Error('Your current password is not correct.');
  }
  set.unsavedCode(await saveLocalAccount(account || userSession, newPassword));
  set.hasAccount(true);
  await logAuditEvent('PASSWORD_CHANGED', {});
};

const recoveryCodeSaved = async () => {
  set.unsavedCode('');
  // If this fails, the code only shows once more
  await setConfigValue(UNSAVED_CODE, '').catch((err) => console.warn('[Store] Could not forget the code:', err));
};

const updateUserDetails = async (details: Pick<UserSession, 'name' | 'role' | 'avatar'>) => {
  const { userSession } = app.store.getState();
  if (!userSession) return;
  const session = { ...userSession, ...details };
  await updateLocalAccountDetails(details);
  if (TEST_TOOLS_ALLOWED && !(await getLocalAccount())) await setConfigValue('test_user', JSON.stringify(session));
  await setConfigValue('auth_session', JSON.stringify({ isAuth: true, session }));
  set.userSession(session);
};

const logout = async () => {
  clearBillDraft();
  await setConfigValue('auth_session', JSON.stringify({ isAuth: false, session: null }));
  await logAuditEvent('USER_LOGOUT', {});
  set.isAuthenticated(false);
  set.userSession(null);
  resetSession();
};

const signup = async (email: string, name: string, storeName: string, password: string) => {
  const { businessProfile, hasStore } = app.store.getState();
  if (await getLocalAccount()) {
    throw new Error('This phone already has an account. Please log in, or use Forgot Password.');
  }
  const session = {
    name: name.trim(),
    email: email.trim(),
    role: 'Store Owner',
  };
  const profile = {
    ...businessProfile,
    tradeName: storeName.trim(),
    // A restored store keeps its bill numbering
    ...(hasStore ? {} : { invoicePrefix: suggestBillPrefix(storeName) }),
  };
  // All at once. An account without the rest could not be used, and would stop a second sign up.
  const code = await saveLocalAccount(session, password, {
    business_profile: JSON.stringify(profile),
    // Sign up is not possible without agreeing
    terms_accepted: JSON.stringify({ version: TERMS_VERSION, at: Date.now() }),
    // It is set up already, and setup would overwrite its GSTIN and state
    setup_pending: hasStore ? '' : '1',
    auth_session: JSON.stringify({ isAuth: true, session }),
  });
  await logAuditEvent('USER_SIGNUP', { email, storeName });
  set.businessProfile(profile);
  set.needsSetup(!hasStore);
  set.hasAccount(true);
  set.unsavedCode(code);
  set.userSession(session);
  set.isAuthenticated(true);
};

const finishSetup = async (type: BusinessTypeId, flags: AppFeatureFlags, details: Partial<BusinessProfile>) => {
  const profile = { ...app.store.getState().businessProfile, ...details };
  if (!flags.enableCashRegister) await closeShiftUncounted(await getDatabase());
  await setConfigValues({
    business_profile: JSON.stringify(profile),
    business_type: type,
    feature_flags: JSON.stringify(flags),
    setup_pending: '',
  });
  await logAuditEvent('SETUP_FINISHED', { type, flags });
  set.businessProfile(profile);
  set.businessType(type);
  set.featureFlags(flags);
  set.needsSetup(false);
};

const setTestToolsOn = async (on: boolean) => {
  if (!TEST_TOOLS_ALLOWED) return;
  await setConfigValue('test_tools', on ? '1' : '');
  set.testToolsOn(on);
};

const setPhoneAlertsOn = async (on: boolean) => {
  await setConfigValue('phone_alerts', on ? 'on' : 'off');
  set.phoneAlertsOn(on);
};

const startTestSession = async () => {
  const { products, customers, suppliers, invoices, businessProfile } = app.store.getState();
  if (!TEST_TOOLS_ALLOWED) return;
  // An empty phone gets a sample store. Existing data is never replaced.
  const isEmpty = [products, customers, suppliers, invoices].every((list) => list.length === 0);
  if (isEmpty) {
    if (!businessProfile.tradeName) await updateBusinessProfile({ tradeName: 'Test Store' });
    await loadSampleStore('retail-wholesale');
  }
  // The test user has no account, so its name and photo are kept on their own
  const savedTester = await getConfigValue('test_user');
  const account: UserSession | null = (await getLocalAccount()) || (savedTester ? JSON.parse(savedTester) : null);
  await startSession({
    name: account?.name || 'Test User',
    email: account?.email || 'test@optistore.local',
    role: account?.role || 'Store Owner',
    avatar: account?.avatar,
  });
};

const setThemeMode = async (mode: ThemeMode) => {
  await setConfigValue('theme_mode', mode);
  set.themeMode(mode);
};

const setBusinessType = async (type: BusinessTypeId) => {
  await setConfigValue('business_type', type);
  set.businessType(type);
};

const loadSampleDataForModel = async (modelId: BusinessTypeId) => {
  const dataset = SAMPLE_DATA_BY_MODEL[modelId];
  if (!dataset) return;
  clearBillDraft();
  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    // Clear rows that point at contacts or items first, or the database refuses to delete them
    await db.runAsync('DELETE FROM ledger_entries WHERE contact_id IS NOT NULL OR transaction_id IS NOT NULL');
    await db.runAsync('DELETE FROM assistant_chats');
    await db.runAsync('DELETE FROM transaction_items');
    await db.runAsync('DELETE FROM transactions');
    await db.runAsync('DELETE FROM bill_of_materials');
    await db.runAsync('DELETE FROM items');
    await db.runAsync('DELETE FROM contacts');

    const now = Date.now();
    for (const p of dataset.products) {
      // Check 1: Guaranteed Math.round((val || 0) * 100)
      const costPaise = Math.round((p.costPrice || 0) * 100);
      const sellPaise = Math.round((p.sellingPrice || 0) * 100);
      const packedMeta = packItemMetadata(p);

      await db.runAsync(
        `INSERT INTO items (
          id, name, sku, barcode, hsn_code, item_type, unit,
          cost_price, selling_price, cgst_rate, sgst_rate, igst_rate,
          current_stock, reorder_level, image_path, is_active, is_deleted,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.id,
          p.name,
          p.sku,
          p.barcode || null,
          '0000',
          p.itemType || 'trading_good',
          p.unit || 'pcs',
          costPaise,
          sellPaise,
          900,
          900,
          1800,
          p.stockQuantity,
          p.reorderLevel,
          packedMeta,
          1,
          0,
          now,
          now,
        ],
      );
    }

    for (const p of dataset.products) {
      for (const b of p.bom || []) {
        await db.runAsync(
          'INSERT INTO bill_of_materials (id, parent_item_id, raw_item_id, quantity_required, created_at) VALUES (?, ?, ?, ?, ?)',
          [generateUUID(), p.id, b.componentProductId, b.quantity, now],
        );
      }
    }

    const contactMeta: Record<string, any> = {};
    for (const s of dataset.suppliers) {
      await db.runAsync(
        'INSERT INTO contacts (id, type, name, phone, gstin, credit_limit, is_active, is_deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [s.id, 'SUPPLIER', s.name, s.phone, null, 0, 1, 0, now, now],
      );
      contactMeta[s.id] = {
        company: s.company,
        email: s.email,
        address: s.address,
        category: s.category,
        totalOrders: s.totalOrders,
      };
    }

    for (const c of dataset.customers) {
      await db.runAsync(
        'INSERT INTO contacts (id, type, name, phone, gstin, credit_limit, is_active, is_deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [c.id, 'CUSTOMER', c.name, c.phone, c.gstin || null, Math.round((c.creditLimit || 0) * 100), 1, 0, now, now],
      );
      if (c.currentBalance && c.currentBalance > 0) {
        const ledgerEntryId = generateUUID();
        await db.runAsync(
          `INSERT INTO ledger_entries (
            id, contact_id, transaction_id, account_category, entry_type,
            amount, receipt_image_path, notes, is_deleted, created_at
          ) VALUES (?, ?, null, 'RECEIVABLE', 'DEBIT', ?, null, 'Opening Khata Balance', 0, ?)`,
          [ledgerEntryId, c.id, Math.round(c.currentBalance * 100), now],
        );
      }
      contactMeta[c.id] = {
        email: c.email,
        address: c.address,
        status: c.status,
        totalSpent: c.totalSpent,
        totalOrders: c.totalOrders,
        tier: c.tier,
        stateCode: c.stateCode,
        currentBalance: c.currentBalance,
      };
    }

    await setConfigValue('contacts_metadata', JSON.stringify(contactMeta));
    // The store's own name, GSTIN and UPI ID are never replaced by sample details
    await setConfigValue('transactions_metadata', '{}');
    await setConfigValue('business_type', modelId);
    await logAuditEvent('SAMPLE_DATA_LOADED', { modelId });
  });

  await reloadFromDatabase();
};

const reopenStore = async () => {
  await reloadFromDatabase();
  resetSession();
};

const loadSampleStore = async (modelId: BusinessTypeId) => {
  await loadSampleDataForModel(modelId);
  await addPracticeHistory(await getDatabase());
  await reopenStore();
};

const clearAllData = async () => {
  clearBillDraft();
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    // Children before parents, or the database refuses to delete them
    await db.runAsync('DELETE FROM ledger_entries');
    await db.runAsync('DELETE FROM bill_of_materials');
    await db.runAsync('DELETE FROM assistant_chats');
    await db.runAsync('DELETE FROM transaction_items');
    await db.runAsync('DELETE FROM transactions');
    await db.runAsync('DELETE FROM items');
    await db.runAsync('DELETE FROM contacts');
    // Plugged leaks: wipe cash shifts, staff rosters, attendance, and reset invoice sequences
    await db.runAsync('DELETE FROM cash_shifts');
    await db.runAsync('DELETE FROM staff_attendance');
    await db.runAsync('DELETE FROM staff');
    await db.runAsync('DELETE FROM invoice_sequences');

    // Names and amounts are also in the activity log and in copies of each bill
    await db.runAsync('DELETE FROM audit_events');
    await db.runAsync('DELETE FROM sync_outbox');
    await db.runAsync(
      "DELETE FROM app_config WHERE key IN ('snoozed_alerts', 'phone_alerts_sent', 'test_user', 'ai_settings') OR key LIKE '%_damaged'",
    );

    await setConfigValue('contacts_metadata', '{}');
    await setConfigValue('transactions_metadata', '{}');
    await setConfigValue('business_profile', JSON.stringify(DEFAULT_BUSINESS_PROFILE));
    await setConfigValue('last_backup_timestamp', '');
    await logAuditEvent('CLEAR_ALL_DATA', {});
  });
  // No record uses a photo any more, so this removes them all
  await purgeOrphanMediaFiles(db);
  await loadAiSettings();

  set.products([]);
  set.suppliers([]);
  set.customers([]);
  set.invoices([]);
  set.businessProfile(DEFAULT_BUSINESS_PROFILE);
  resetSession();
};

const updatePrinterConfig = async (configUpdate: Partial<PrinterConfig>) => {
  const { printerConfig } = app.store.getState();
  const updated = { ...printerConfig, ...configUpdate };
  set.printerConfig(updated);
  await setConfigValue('printer_config', JSON.stringify(updated));
  await logAuditEvent('PRINTER_CONFIG_UPDATED', { updatedKeys: Object.keys(configUpdate) });
};

const toggleFeatureFlag = async (key: keyof AppFeatureFlags, value: boolean) => {
  const { featureFlags } = app.store.getState();
  const updated = { ...featureFlags, [key]: value };
  const db = await getDatabase();

  // Auto-close open shifts when Cash Register is disabled
  if (key === 'enableCashRegister' && !value) {
    await closeShiftUncounted(db);
  }

  // 1. DISK WRITE FIRST (Pessimistic Write Ordering)
  await setConfigValue('feature_flags', JSON.stringify(updated));
  await logAuditEvent('FEATURE_FLAG_TOGGLED', { key, value });
  // 2. STATE UPDATE AFTER DISK WRITE
  set.featureFlags(updated);
};

const setLanguage = async (newLang: AppLanguage) => {
  await setConfigValue('app_language', newLang);
  await logAuditEvent('LANGUAGE_CHANGED', { language: newLang });
  set.language(newLang);
};

const updateBusinessProfile = async (profileUpdate: Partial<BusinessProfile>) => {
  const { businessProfile } = app.store.getState();
  const updated = { ...businessProfile, ...profileUpdate };
  if (profileUpdate.businessType) {
    set.businessType(profileUpdate.businessType as BusinessTypeId);
    await setConfigValue('business_type', profileUpdate.businessType);
  }
  await setConfigValue('business_profile', JSON.stringify(updated));
  await logAuditEvent('PROFILE_UPDATED', { updatedKeys: Object.keys(profileUpdate) });
  set.businessProfile(updated);
};

// Deleted products stay in the table for old bills, so give up their SKU when it is needed again
const claimSku = async (skuCode: string, productId: string) => {
  const db = await getDatabase();
  const owner = await db.getFirstAsync<{ id: string; name: string; is_deleted: number }>(
    'SELECT id, name, is_deleted FROM items WHERE sku = ? AND id != ?',
    [skuCode, productId],
  );
  if (!owner) return;
  if (!owner.is_deleted) {
    throw new Error(`Item code ${skuCode} is already used by ${owner.name}. Please enter another one.`);
  }
  await db.runAsync('UPDATE items SET sku = ? WHERE id = ?', [`${skuCode}#${owner.id}`, owner.id]);
};

// Product Mutators (Check 2: Pessimistic Write Ordering)
const addProduct = async (productData: Omit<Product, 'id'>): Promise<Product> => {
  const newId = generateUUID();
  const newProduct: Product = {
    ...productData,
    id: newId,
    itemType: productData.itemType || 'trading_good',
    unit: productData.unit || 'pcs',
    wholesaleMinQty: productData.wholesaleMinQty || 1,
    bom: productData.bom || [],
  };

  const db = await getDatabase();
  const now = Date.now();
  // Check 1: Guaranteed Math.round((val || 0) * 100)
  const costPaise = Math.round((newProduct.costPrice || 0) * 100);
  const sellPaise = Math.round((newProduct.sellingPrice || 0) * 100);
  const packedMeta = packItemMetadata(newProduct);
  await claimSku(newProduct.sku, newProduct.id);

  // 1. DISK WRITE FIRST
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO items (
        id, name, sku, barcode, hsn_code, item_type, unit,
        cost_price, selling_price, cgst_rate, sgst_rate, igst_rate,
        current_stock, reorder_level, image_path, is_active, is_deleted,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newProduct.id,
        newProduct.name,
        newProduct.sku,
        newProduct.barcode || null,
        newProduct.hsnCode || '0000',
        newProduct.itemType || 'trading_good',
        newProduct.unit || 'pcs',
        costPaise,
        sellPaise,
        newProduct.cgstRate ?? 900,
        newProduct.sgstRate ?? 900,
        newProduct.igstRate ?? 1800,
        newProduct.stockQuantity,
        newProduct.reorderLevel,
        packedMeta,
        1,
        0,
        now,
        now,
      ],
    );

    if (newProduct.bom && newProduct.bom.length > 0) {
      for (const b of newProduct.bom) {
        await db.runAsync(
          'INSERT INTO bill_of_materials (id, parent_item_id, raw_item_id, quantity_required, created_at) VALUES (?, ?, ?, ?, ?)',
          [generateUUID(), newProduct.id, b.componentProductId, b.quantity, now],
        );
      }
    }
  });

  await logAuditEvent('PRODUCT_ADDED', { id: newProduct.id, sku: newProduct.sku });
  await recordSyncOutbox('items', newProduct.id, 'INSERT', newProduct);

  // 2. STATE UPDATE AFTER DISK WRITE
  set.products((prev) => [newProduct, ...prev]);

  return newProduct;
};

const updateProduct = async (id: string, productData: Partial<Product>): Promise<void> => {
  const { products } = app.store.getState();
  const db = await getDatabase();
  const target = products.find((p) => p.id === id);
  if (!target) return;
  const merged = { ...target, ...productData };
  const now = Date.now();
  // Check 1: Guaranteed Math.round((val || 0) * 100)
  const costPaise = Math.round((merged.costPrice || 0) * 100);
  const sellPaise = Math.round((merged.sellingPrice || 0) * 100);
  const packedMeta = packItemMetadata(merged);
  await claimSku(merged.sku, id);

  // 1. DISK WRITE FIRST
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE items SET
        name = ?, sku = ?, barcode = ?, hsn_code = ?, item_type = ?, unit = ?,
        cost_price = ?, selling_price = ?, cgst_rate = ?, sgst_rate = ?, igst_rate = ?,
        current_stock = ?, reorder_level = ?, image_path = ?, updated_at = ?
      WHERE id = ?`,
      [
        merged.name,
        merged.sku,
        merged.barcode || null,
        merged.hsnCode || '0000',
        merged.itemType || 'trading_good',
        merged.unit || 'pcs',
        costPaise,
        sellPaise,
        merged.cgstRate ?? 900,
        merged.sgstRate ?? 900,
        merged.igstRate ?? 1800,
        merged.stockQuantity,
        merged.reorderLevel,
        packedMeta,
        now,
        id,
      ],
    );

    if (productData.bom !== undefined) {
      await db.runAsync('DELETE FROM bill_of_materials WHERE parent_item_id = ?', [id]);
      for (const b of productData.bom) {
        await db.runAsync(
          'INSERT INTO bill_of_materials (id, parent_item_id, raw_item_id, quantity_required, created_at) VALUES (?, ?, ?, ?, ?)',
          [generateUUID(), id, b.componentProductId, b.quantity, now],
        );
      }
    }
  });

  await logAuditEvent('PRODUCT_UPDATED', { id });
  await recordSyncOutbox('items', id, 'UPDATE', merged);

  // 2. STATE UPDATE AFTER DISK WRITE
  set.products((prev) => prev.map((p) => (p.id === id ? { ...p, ...productData } : p)));
};

const deleteProduct = async (id: string): Promise<void> => {
  const db = await getDatabase();
  // 1. DISK WRITE FIRST
  await db.runAsync('UPDATE items SET is_deleted = 1, updated_at = ? WHERE id = ?', [Date.now(), id]);
  await logAuditEvent('PRODUCT_DELETED', { id });
  await recordSyncOutbox('items', id, 'DELETE', { id });

  // 2. STATE UPDATE AFTER DISK WRITE
  set.products((prev) => prev.filter((p) => p.id !== id));
};

const adjustStock = async (productId: string, delta: number): Promise<void> => {
  const db = await getDatabase();
  // 1. DISK WRITE FIRST
  await db.runAsync('UPDATE items SET current_stock = MAX(0, current_stock + ?), updated_at = ? WHERE id = ?', [
    delta,
    Date.now(),
    productId,
  ]);
  await logAuditEvent('STOCK_ADJUSTED', { productId, delta });

  // 2. STATE UPDATE AFTER DISK WRITE
  set.products((prev) =>
    prev.map((p) => {
      if (p.id === productId) {
        const newQty = Math.max(0, p.stockQuantity + delta);
        return { ...p, stockQuantity: newQty };
      }
      return p;
    }),
  );
};

const executeProductionRun = async (
  finishedProductId: string,
  batchQty: number,
): Promise<{ success: boolean; message: string }> => {
  const { products } = app.store.getState();
  if (batchQty <= 0) {
    return { success: false, message: 'Make at least 1.' };
  }

  const feasibility = checkProductionFeasibility(products, finishedProductId, batchQty);
  const targetProduct = products.find((p) => p.id === finishedProductId);

  if (!targetProduct) {
    return { success: false, message: 'This product was not found.' };
  }

  if (!feasibility.possible) {
    const shortages = feasibility.requirements
      .filter((r) => !r.sufficient)
      .map((r) => `${r.componentName} (needs ${r.requiredQty} ${r.unit}, has ${r.availableQty})`)
      .join(', ');

    return {
      success: false,
      message: `Not enough raw material: ${shortages}. You can make ${feasibility.maxPossible} now.`,
    };
  }

  // 1. DISK TRANSACTION FIRST
  const db = await getDatabase();
  const now = Date.now();

  await db.withTransactionAsync(async () => {
    // Increase finished good
    await db.runAsync('UPDATE items SET current_stock = current_stock + ?, updated_at = ? WHERE id = ?', [
      batchQty,
      now,
      finishedProductId,
    ]);

    // Deduct required raw items
    for (const req of feasibility.requirements) {
      await db.runAsync('UPDATE items SET current_stock = MAX(0, current_stock - ?), updated_at = ? WHERE id = ?', [
        req.requiredQty,
        now,
        req.componentProductId,
      ]);
    }
  });

  await logAuditEvent('PRODUCTION_RUN', { finishedProductId, batchQty });

  // 2. STATE UPDATE AFTER DISK WRITE
  set.products((prev) => {
    const requirementMap = new Map<string, number>();
    feasibility.requirements.forEach((r) => {
      requirementMap.set(r.componentProductId, r.requiredQty);
    });

    return prev.map((p) => {
      if (p.id === finishedProductId) {
        return { ...p, stockQuantity: p.stockQuantity + batchQty };
      }
      if (requirementMap.has(p.id)) {
        const required = requirementMap.get(p.id)!;
        return { ...p, stockQuantity: Math.max(0, p.stockQuantity - required) };
      }
      return p;
    });
  });

  return {
    success: true,
    message: `${batchQty} ${targetProduct.name} added to stock.`,
  };
};

// Contacts: Suppliers (Pessimistic Write Ordering)
const addSupplier = async (supplierData: Omit<Supplier, 'id' | 'totalOrders'>): Promise<Supplier> => {
  const newId = generateUUID();
  const newSupplier: Supplier = {
    ...supplierData,
    id: newId,
    totalOrders: 0,
  };

  const db = await getDatabase();
  const now = Date.now();

  // 1. DISK WRITE FIRST
  await db.runAsync(
    'INSERT INTO contacts (id, type, name, phone, gstin, credit_limit, is_active, is_deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [newId, 'SUPPLIER', newSupplier.name, newSupplier.phone, null, 0, 1, 0, now, now],
  );

  const contactMeta = await readDetails('contacts_metadata');
  contactMeta[newId] = {
    company: newSupplier.company,
    email: newSupplier.email,
    address: newSupplier.address,
    category: newSupplier.category,
    totalOrders: 0,
  };
  await setConfigValue('contacts_metadata', JSON.stringify(contactMeta));
  await logAuditEvent('SUPPLIER_ADDED', { id: newId, name: newSupplier.name });

  // 2. STATE UPDATE AFTER DISK WRITE
  set.suppliers((prev) => [newSupplier, ...prev]);

  return newSupplier;
};

const updateSupplier = async (id: string, supplierData: Partial<Supplier>): Promise<void> => {
  const { suppliers } = app.store.getState();
  const db = await getDatabase();
  const target = suppliers.find((s) => s.id === id);
  if (!target) return;
  const merged = { ...target, ...supplierData };

  // 1. DISK WRITE FIRST
  await db.runAsync('UPDATE contacts SET name = ?, phone = ?, is_active = ?, updated_at = ? WHERE id = ?', [
    merged.name,
    merged.phone,
    merged.status === 'Active' ? 1 : 0,
    Date.now(),
    id,
  ]);

  const contactMeta = await readDetails('contacts_metadata');
  contactMeta[id] = {
    ...contactMeta[id],
    company: merged.company,
    email: merged.email,
    address: merged.address,
    category: merged.category,
  };
  await setConfigValue('contacts_metadata', JSON.stringify(contactMeta));

  // 2. STATE UPDATE AFTER DISK WRITE
  set.suppliers((prev) => prev.map((s) => (s.id === id ? { ...s, ...supplierData } : s)));
};

const deleteSupplier = async (id: string): Promise<void> => {
  const db = await getDatabase();
  // 1. DISK WRITE FIRST
  await db.runAsync('UPDATE contacts SET is_deleted = 1, updated_at = ? WHERE id = ?', [Date.now(), id]);

  // 2. STATE UPDATE AFTER DISK WRITE
  set.suppliers((prev) => prev.filter((s) => s.id !== id));
};

// Contacts: Customers (Pessimistic Write Ordering)
const addCustomer = async (customerData: Omit<Customer, 'id' | 'totalSpent' | 'totalOrders'>): Promise<Customer> => {
  const { businessProfile } = app.store.getState();
  const newId = generateUUID();
  const newCustomer: Customer = {
    ...customerData,
    id: newId,
    tier: customerData.tier || (customerData.status === 'VIP' ? 'VIP' : 'Standard'),
    gstin: customerData.gstin || '',
    stateCode: customerData.stateCode || businessProfile.stateCode,
    creditLimit: customerData.creditLimit ?? (customerData.status === 'VIP' ? 50000 : 20000),
    currentBalance: customerData.currentBalance || 0,
    totalSpent: 0,
    totalOrders: 0,
  };

  const db = await getDatabase();
  const now = Date.now();
  // Check 1: Guaranteed Math.round((val || 0) * 100)
  const credPaise = Math.round((newCustomer.creditLimit || 0) * 100);

  // 1. DISK WRITE FIRST
  await db.runAsync(
    'INSERT INTO contacts (id, type, name, phone, gstin, credit_limit, is_active, is_deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [newId, 'CUSTOMER', newCustomer.name, newCustomer.phone, newCustomer.gstin || null, credPaise, 1, 0, now, now],
  );

  const contactMeta = await readDetails('contacts_metadata');
  contactMeta[newId] = {
    email: newCustomer.email,
    address: newCustomer.address,
    status: newCustomer.status,
    totalSpent: 0,
    totalOrders: 0,
    tier: newCustomer.tier,
    stateCode: newCustomer.stateCode,
    currentBalance: newCustomer.currentBalance,
  };
  await setConfigValue('contacts_metadata', JSON.stringify(contactMeta));
  await logAuditEvent('CUSTOMER_ADDED', { id: newId, name: newCustomer.name });

  // 2. STATE UPDATE AFTER DISK WRITE
  set.customers((prev) => [newCustomer, ...prev]);

  return newCustomer;
};

const updateCustomer = async (id: string, customerData: Partial<Customer>): Promise<void> => {
  const { customers } = app.store.getState();
  const db = await getDatabase();
  const target = customers.find((c) => c.id === id);
  if (!target) return;
  const merged = { ...target, ...customerData };
  // Check 1: Guaranteed Math.round((val || 0) * 100)
  const credPaise = Math.round((merged.creditLimit || 0) * 100);

  // 1. DISK WRITE FIRST
  await db.runAsync(
    'UPDATE contacts SET name = ?, phone = ?, gstin = ?, credit_limit = ?, updated_at = ? WHERE id = ?',
    [merged.name, merged.phone, merged.gstin || null, credPaise, Date.now(), id],
  );

  const contactMeta = await readDetails('contacts_metadata');
  contactMeta[id] = {
    ...contactMeta[id],
    email: merged.email,
    address: merged.address,
    status: merged.status,
    tier: merged.tier,
    stateCode: merged.stateCode,
    currentBalance: merged.currentBalance,
  };
  await setConfigValue('contacts_metadata', JSON.stringify(contactMeta));

  // 2. STATE UPDATE AFTER DISK WRITE
  set.customers((prev) => prev.map((c) => (c.id === id ? { ...c, ...customerData } : c)));
};

const deleteCustomer = async (id: string): Promise<void> => {
  const db = await getDatabase();
  // 1. DISK WRITE FIRST
  await db.runAsync('UPDATE contacts SET is_deleted = 1, updated_at = ? WHERE id = ?', [Date.now(), id]);

  // 2. STATE UPDATE AFTER DISK WRITE
  set.customers((prev) => prev.filter((c) => c.id !== id));
};

// Invoices & Billing (Check 2: Pessimistic Write Ordering & Check 3: Sequence Consistency)
const createInvoice = async (
  invoiceData: Omit<Invoice, 'id' | 'invoiceNumber' | 'date'> & { date?: string },
): Promise<Invoice> => {
  const { businessType, businessProfile, products } = app.store.getState();
  const db = await getDatabase();
  const dateStr = invoiceData.date || localDateString();
  const newId = generateUUID();
  const now = Date.now();
  const fy = getCurrentFinancialYear();
  const activeBizConfig = getBusinessConfig(businessType);

  // Check 1: Guaranteed Math.round((val || 0) * 100)
  const totalPaise = Math.round((invoiceData.subtotal || 0) * 100);
  const taxPaise = Math.round((invoiceData.tax || 0) * 100);
  const netPaise = Math.round((invoiceData.totalAmount || 0) * 100);

  let officialInvoiceNum = '';

  // 1. ATOMIC DISK WRITE FIRST (Invoice Number Allocation + Transaction + Items + Stock inside ONE transaction)
  await db.withTransactionAsync(async () => {
    // Allocate official sequential invoice number INSIDE transaction
    const seqRow = await db.getFirstAsync<{ last_sequence_number: number; prefix: string }>(
      'SELECT last_sequence_number, prefix FROM invoice_sequences WHERE financial_year = ?',
      [fy],
    );
    const nextSeq = (seqRow ? seqRow.last_sequence_number : 0) + 1;
    const prefix = seqRow ? seqRow.prefix : `INV-${fy.slice(0, 4)}-`;
    officialInvoiceNum = `${prefix}${String(nextSeq).padStart(3, '0')}`;

    if (seqRow) {
      await db.runAsync('UPDATE invoice_sequences SET last_sequence_number = ? WHERE financial_year = ?', [
        nextSeq,
        fy,
      ]);
    } else {
      await db.runAsync(
        'INSERT INTO invoice_sequences (financial_year, prefix, last_sequence_number) VALUES (?, ?, ?)',
        [fy, prefix, nextSeq],
      );
    }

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
        newId,
        officialInvoiceNum,
        fy,
        invoiceData.customerId,
        'SALE',
        totalPaise,
        taxPaise,
        netPaise,
        invoiceData.paymentMethod,
        invoiceData.paymentMethod === 'Cash' ? netPaise : 0,
        invoiceData.paymentMethod === 'UPI' ? netPaise : 0,
        invoiceData.status === 'Pending' ? netPaise : 0,
        null,
        'PENDING_PRINT',
        invoiceData.status,
        null,
        businessProfile.tradeName || businessProfile.legalName || 'OptiStore Flagship',
        businessProfile.gstin || '',
        businessProfile.address || '',
        businessProfile.phone || '',
        0,
        now,
        now,
      ],
    );

    for (const item of invoiceData.items) {
      const prod = products.find((p) => p.id === item.productId);
      const cgstRate = prod?.cgstRate ?? 900;
      const sgstRate = prod?.sgstRate ?? 900;
      const igstRate = prod?.igstRate ?? 1800;
      const taxablePaise = Math.round((item.total || 0) * 100);

      const isInterState = Boolean(invoiceData.taxSplit?.isInterState);
      const taxTotalPaise = isInterState
        ? Math.round((taxablePaise * igstRate) / 10000)
        : Math.round((taxablePaise * (cgstRate + sgstRate)) / 10000);
      const lineTotalPaise = taxablePaise + taxTotalPaise;

      await db.runAsync(
        `INSERT INTO transaction_items (
          id, transaction_id, item_id, item_name_snapshot, hsn_code_snapshot,
          unit_cost_snapshot, unit_sold_snapshot, cgst_rate_snapshot,
          sgst_rate_snapshot, igst_rate_snapshot, quantity,
          taxable_amount, tax_total, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          generateUUID(),
          newId,
          item.productId,
          item.name,
          prod?.hsnCode || '0000',
          Math.round((item.originalPrice || prod?.costPrice || 0) * 100),
          Math.round((item.price || 0) * 100),
          isInterState ? 0 : cgstRate,
          isInterState ? 0 : sgstRate,
          isInterState ? igstRate : 0,
          item.quantity,
          taxablePaise,
          taxTotalPaise,
          lineTotalPaise,
        ],
      );

      // Deduct stock in items table
      await db.runAsync('UPDATE items SET current_stock = MAX(0, current_stock - ?), updated_at = ? WHERE id = ?', [
        item.quantity,
        now,
        item.productId,
      ]);

      if (activeBizConfig.deductRawMaterialsOnSale) {
        const bomRows = await db.getAllAsync<{ raw_item_id: string; quantity_required: number }>(
          'SELECT raw_item_id, quantity_required FROM bill_of_materials WHERE parent_item_id = ?',
          [item.productId],
        );
        for (const b of bomRows) {
          await db.runAsync('UPDATE items SET current_stock = MAX(0, current_stock - ?), updated_at = ? WHERE id = ?', [
            b.quantity_required * item.quantity,
            now,
            b.raw_item_id,
          ]);
        }
      }
    }

    // Store invoice metadata
    const txMeta = await readDetails('transactions_metadata');
    txMeta[newId] = {
      customerName: invoiceData.customerName,
      customerPhone: invoiceData.customerPhone,
      customerEmail: invoiceData.customerEmail,
      customerAddress: invoiceData.customerAddress,
      discount: invoiceData.discount,
      channel: invoiceData.channel,
      invoiceType: invoiceData.invoiceType,
      b2bDetails: invoiceData.b2bDetails,
      taxSplit: invoiceData.taxSplit,
    };
    await setConfigValue('transactions_metadata', JSON.stringify(txMeta));
  });

  await logAuditEvent('INVOICE_CREATED', { id: newId, invoiceNumber: officialInvoiceNum });
  await recordSyncOutbox('transactions', newId, 'INSERT', { id: newId, invoiceNumber: officialInvoiceNum });

  // 2. STATE UPDATE ONLY AFTER DISK WRITE COMPLETES
  // Check 3: Synchronized official sequence number between memory and disk
  const newInvoice: Invoice = {
    ...invoiceData,
    id: newId,
    invoiceNumber: officialInvoiceNum,
    date: dateStr,
    sellerTradeName: businessProfile.tradeName || businessProfile.legalName || 'OptiStore Flagship',
    sellerGstin: businessProfile.gstin || '',
    sellerAddress: businessProfile.address || '',
    sellerPhone: businessProfile.phone || '',
  };

  set.products((prev) => {
    const updatedProducts = [...prev];
    invoiceData.items.forEach((item) => {
      const prod = updatedProducts.find((p) => p.id === item.productId);
      if (!prod) return;
      prod.stockQuantity = Math.max(0, prod.stockQuantity - item.quantity);

      if (activeBizConfig.deductRawMaterialsOnSale && prod.bom && prod.bom.length > 0) {
        const bomReqs = resolveAtomicBOM(updatedProducts, prod.id, item.quantity);
        bomReqs.forEach((req) => {
          const rawItem = updatedProducts.find((p) => p.id === req.componentProductId);
          if (rawItem) {
            rawItem.stockQuantity = Math.max(0, rawItem.stockQuantity - req.requiredQty);
          }
        });
      }
    });
    return updatedProducts;
  });

  set.customers((prev) =>
    prev.map((c) => {
      if (c.id === invoiceData.customerId) {
        const isPending = invoiceData.status === 'Pending';
        const addedBalance = isPending ? invoiceData.totalAmount : 0;
        return {
          ...c,
          totalOrders: c.totalOrders + 1,
          totalSpent: c.totalSpent + (invoiceData.status === 'Paid' ? invoiceData.totalAmount : 0),
          currentBalance: (c.currentBalance || 0) + addedBalance,
        };
      }
      return c;
    }),
  );

  set.invoices((prev) => [newInvoice, ...prev]);

  return newInvoice;
};

const updateInvoiceStatus = async (id: string, status: InvoiceStatus): Promise<void> => {
  const db = await getDatabase();
  // 1. DISK WRITE FIRST
  await db.runAsync('UPDATE transactions SET status = ?, updated_at = ? WHERE id = ?', [
    status === 'Paid' ? 'COMPLETED' : status,
    Date.now(),
    id,
  ]);
  await logAuditEvent('INVOICE_STATUS_UPDATED', { id, status });

  // 2. STATE UPDATE AFTER DISK WRITE
  set.invoices((prev) => prev.map((inv) => (inv.id === id ? { ...inv, status } : inv)));
};

const refreshAfterSave = (billIds?: string[]) =>
  inTurn(async () => {
    if (billIds && !needsFullRead) {
      try {
        if (await readChanges(billIds)) return;
      } catch (err) {
        console.warn('[Store] The short read failed, so everything is read:', err);
      }
    }
    await readEverything();
  }).catch((err) => {
    needsFullRead = true;
    console.warn('[Store] Saved, but the lists could not be read again:', err);
  });

const unpaidRules = () => {
  const { featureFlags, businessType } = app.store.getState();
  return {
    needsOpenShift: featureFlags.enableCashRegister,
    madeToOrder: getBusinessConfig(businessType).deductRawMaterialsOnSale,
  };
};

const payBillInCash = async (id: string) => {
  const saved = await payUnpaidInCash(await getDatabase(), id, unpaidRules());
  await logAuditEvent('BILL_PAID_IN_CASH', { id, ...saved });
  await refreshAfterSave([id]);
  return saved;
};

const cancelBill = async (id: string) => {
  const saved = await cancelUnpaidBill(await getDatabase(), id, unpaidRules());
  await logAuditEvent('BILL_CANCELLED', { id, ...saved });
  await refreshAfterSave([id]);
  return saved;
};

const returnItems = async (request: ReturnRequest) => {
  const saved = await saveReturn(await getDatabase(), request);
  await logAuditEvent('ITEMS_RETURNED', { billId: request.billId, ...saved });
  await refreshAfterSave([request.billId]);
  return saved;
};
// Initial Boot & Legacy Migration Check
async function initializeAndMigrate() {
  set.isLoaded(false);
  set.startFailed(false);
  try {
    const db = await initDatabaseSchema();
    const legacyMigrated = await getConfigValue('legacy_migrated');

    if (!legacyMigrated) {
      console.log('[Store] Checking for legacy AsyncStorage data to migrate...');
      const savedProducts = await getStorageItem<Product[]>(STORAGE_KEYS.PRODUCTS);
      const savedSuppliers = await getStorageItem<Supplier[]>(STORAGE_KEYS.SUPPLIERS);
      const savedCustomers = await getStorageItem<Customer[]>(STORAGE_KEYS.CUSTOMERS);
      const savedInvoices = await getStorageItem<Invoice[]>(STORAGE_KEYS.INVOICES);
      const savedProfile = await getStorageItem<BusinessProfile>(STORAGE_KEYS.BUSINESS_PROFILE);
      const savedType = await getStorageItem<BusinessTypeId>(STORAGE_KEYS.BUSINESS_TYPE);
      const savedTheme = await getStorageItem<ThemeMode>(STORAGE_KEYS.THEME);
      const savedAuth = await getStorageItem<{ isAuth: boolean; session: any }>(STORAGE_KEYS.AUTH);

      const hasLegacyData = Boolean(
        (savedProducts && savedProducts.length > 0) ||
        (savedCustomers && savedCustomers.length > 0) ||
        (savedInvoices && savedInvoices.length > 0),
      );

      await db.withTransactionAsync(async () => {
        // Migrate Products & BOM
        if (savedProducts && savedProducts.length > 0) {
          for (const p of savedProducts) {
            const now = Date.now();
            // Check 1: Guaranteed Math.round((val || 0) * 100)
            const costPaise = Math.round((p.costPrice || 0) * 100);
            const sellPaise = Math.round((p.sellingPrice || 0) * 100);
            const packedMeta = packItemMetadata(p);

            await db.runAsync(
              `INSERT OR REPLACE INTO items (
                  id, name, sku, barcode, hsn_code, item_type, unit,
                  cost_price, selling_price, cgst_rate, sgst_rate, igst_rate,
                  current_stock, reorder_level, image_path, is_active, is_deleted,
                  created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                p.id,
                p.name,
                p.sku,
                p.barcode || null,
                '0000',
                p.itemType || 'trading_good',
                p.unit || 'pcs',
                costPaise,
                sellPaise,
                900,
                900,
                1800,
                p.stockQuantity || 0,
                p.reorderLevel || 5,
                packedMeta,
                1,
                0,
                now,
                now,
              ],
            );

            if (p.bom && p.bom.length > 0) {
              for (const b of p.bom) {
                await db.runAsync(
                  'INSERT OR REPLACE INTO bill_of_materials (id, parent_item_id, raw_item_id, quantity_required, created_at) VALUES (?, ?, ?, ?, ?)',
                  [generateUUID(), p.id, b.componentProductId, b.quantity, now],
                );
              }
            }
          }
        }

        // Migrate Contacts (Suppliers & Customers)
        const contactMetaMap: Record<string, any> = {};

        if (savedSuppliers && savedSuppliers.length > 0) {
          for (const s of savedSuppliers) {
            const now = Date.now();
            await db.runAsync(
              'INSERT OR REPLACE INTO contacts (id, type, name, phone, gstin, credit_limit, is_active, is_deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [s.id, 'SUPPLIER', s.name, s.phone || '', null, 0, s.status === 'Active' ? 1 : 0, 0, now, now],
            );
            contactMetaMap[s.id] = {
              company: s.company,
              email: s.email,
              address: s.address,
              category: s.category,
              totalOrders: s.totalOrders,
            };
          }
        }

        if (savedCustomers && savedCustomers.length > 0) {
          for (const c of savedCustomers) {
            const now = Date.now();
            // Check 1: Guaranteed Math.round((val || 0) * 100)
            const credPaise = Math.round((c.creditLimit || 0) * 100);
            await db.runAsync(
              'INSERT OR REPLACE INTO contacts (id, type, name, phone, gstin, credit_limit, is_active, is_deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [c.id, 'CUSTOMER', c.name, c.phone || '', c.gstin || null, credPaise, 1, 0, now, now],
            );
            contactMetaMap[c.id] = {
              email: c.email,
              address: c.address,
              status: c.status,
              totalSpent: c.totalSpent,
              totalOrders: c.totalOrders,
              tier: c.tier,
              stateCode: c.stateCode,
              currentBalance: c.currentBalance,
            };
          }
        }

        if (Object.keys(contactMetaMap).length > 0) {
          await setConfigValue('contacts_metadata', JSON.stringify(contactMetaMap));
        }

        // Migrate Invoices
        const txMetaMap: Record<string, any> = {};

        if (savedInvoices && savedInvoices.length > 0) {
          for (const inv of savedInvoices) {
            const now = inv.date ? new Date(inv.date).getTime() : Date.now();
            // Check 1: Guaranteed Math.round((val || 0) * 100)
            const totalPaise = Math.round((inv.subtotal || 0) * 100);
            const taxPaise = Math.round((inv.tax || 0) * 100);
            const netPaise = Math.round((inv.totalAmount || 0) * 100);
            const fy = getCurrentFinancialYear();

            await db.runAsync(
              `INSERT OR REPLACE INTO transactions (
                  id, invoice_number, financial_year, contact_id, transaction_type,
                  total_amount, tax_amount, net_payable, payment_mode,
                  cash_paid, upi_paid, khata_added, upi_reference,
                  print_status, status, receipt_image_path, is_deleted,
                  created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                inv.id,
                inv.invoiceNumber,
                fy,
                inv.customerId,
                'SALE',
                totalPaise,
                taxPaise,
                netPaise,
                inv.paymentMethod || 'UPI',
                0,
                0,
                0,
                null,
                'COMPLETED',
                inv.status || 'Paid',
                null,
                0,
                now,
                now,
              ],
            );

            if (inv.items && inv.items.length > 0) {
              for (const it of inv.items) {
                const prodMatch = savedProducts?.find((p) => p.id === it.productId);
                const cgst = prodMatch?.cgstRate ?? 900;
                const sgst = prodMatch?.sgstRate ?? 900;
                const igst = prodMatch?.igstRate ?? 1800;
                const taxable = Math.round((it.total || 0) * 100);
                const taxTot = Math.round((taxable * (cgst + sgst)) / 10000);
                await db.runAsync(
                  `INSERT OR REPLACE INTO transaction_items (
                        id, transaction_id, item_id, item_name_snapshot, hsn_code_snapshot,
                        unit_cost_snapshot, unit_sold_snapshot, cgst_rate_snapshot,
                        sgst_rate_snapshot, igst_rate_snapshot, quantity,
                        taxable_amount, tax_total, line_total
                      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                  [
                    generateUUID(),
                    inv.id,
                    it.productId,
                    it.name,
                    prodMatch?.hsnCode || '0000',
                    Math.round((it.originalPrice || it.price || 0) * 100),
                    Math.round((it.price || 0) * 100),
                    cgst,
                    sgst,
                    igst,
                    it.quantity,
                    taxable,
                    taxTot,
                    taxable + taxTot,
                  ],
                );
              }
            }

            txMetaMap[inv.id] = {
              customerName: inv.customerName,
              customerPhone: inv.customerPhone,
              customerEmail: inv.customerEmail,
              customerAddress: inv.customerAddress,
              discount: inv.discount,
              channel: inv.channel,
              invoiceType: inv.invoiceType,
              b2bDetails: inv.b2bDetails,
              taxSplit: inv.taxSplit,
            };
          }
        }

        if (Object.keys(txMetaMap).length > 0) {
          await setConfigValue('transactions_metadata', JSON.stringify(txMetaMap));
        }

        if (savedProfile) await setConfigValue('business_profile', JSON.stringify(savedProfile));
        if (savedType) await setConfigValue('business_type', savedType);
        if (savedTheme) await setConfigValue('theme_mode', savedTheme);
        if (savedAuth) await setConfigValue('auth_session', JSON.stringify(savedAuth));

        await logAuditEvent('LEGACY_MIGRATION', { migrated: true, hasLegacyData });
        await setConfigValue('legacy_migrated', '1');
      });

      // Clear legacy AsyncStorage records
      await clearAllStorage();
      console.log('[Store] Legacy migration completed and legacy keys cleared.');
    }

    // Hydrate React state from SQLite
    await reloadFromDatabase();
  } catch (err) {
    console.error('[Store] Initialization error:', err);
    set.startFailed(true);
  } finally {
    set.isLoaded(true);
  }
}

/** Starts the store once, when the app opens */
export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  useEffect(() => set.systemScheme(systemScheme), [systemScheme]);
  useEffect(() => {
    initializeAndMigrate();
  }, []);
  return <>{children}</>;
};

const actions = {
  openStore: initializeAndMigrate,
  reopenStore,
  reloadFromDatabase,
  refreshAfterSave,
  login,
  resetPassword,
  changePassword,
  recoveryCodeSaved,
  updateUserDetails,
  logout,
  signup,
  finishSetup,
  setTestToolsOn,
  setPhoneAlertsOn,
  startTestSession,
  setThemeMode,
  setBusinessType,
  loadSampleStore,
  clearAllData,
  updatePrinterConfig,
  toggleFeatureFlag,
  setLanguage,
  updateBusinessProfile,
  addProduct,
  updateProduct,
  deleteProduct,
  adjustStock,
  executeProductionRun,
  addSupplier,
  updateSupplier,
  deleteSupplier,
  addCustomer,
  updateCustomer,
  deleteCustomer,
  createInvoice,
  updateInvoiceStatus,
  payBillInCash,
  cancelBill,
  returnItems,
  setActiveTab: set.activeTab,
};

/** Worked out from the fields. Each gives the same object until its field changes. */
const derived = {
  businessConfig: (state: AppFields) => getBusinessConfig(state.businessType),
  colors: (state: AppFields) => getThemeColors(state.themeMode),
  t: (state: AppFields) => TRANSLATIONS[state.language] || TRANSLATIONS.en_simple,
};

const readKey = (state: AppFields, key: string): unknown => {
  if (key in derived) return derived[key as keyof typeof derived](state);
  if (key in actions) return actions[key as keyof typeof actions];
  return state[key as keyof AppFields];
};
const ALL_KEYS = [
  ...Object.keys(app.store.getState()),
  ...Object.keys(derived),
  ...Object.keys(actions),
] as (keyof AppStore)[];

/**
 * The shared store. Name what the component uses, and it only draws again when one of those changes:
 *
 *   const { products, addProduct } = useAppStore('products', 'addProduct');
 *
 * Without names it gives everything, and draws again on every change.
 */
export function useAppStore(): AppStore;
export function useAppStore<K extends keyof AppStore>(...keys: K[]): Pick<AppStore, K>;
export function useAppStore(...keys: (keyof AppStore)[]): Partial<AppStore> {
  const wanted = keys.length ? keys : ALL_KEYS;
  return useStore(
    app.store,
    useShallow((state: AppFields) => Object.fromEntries(wanted.map((key) => [key, readKey(state, key)]))),
  );
}
