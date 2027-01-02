import type { Area, AssistantId } from './assistants';
import * as SQLite from 'expo-sqlite';
import { getContactBalances } from './khataEngine';
import { checkBackupHealth } from './watchdog';
import { NO_COST_SALES, noCostNote } from './missingCost';
import { rupees } from './shareSummary';
import { localDateString } from './utils';
import { chargesGst } from './taxEngine';
import { getDrawerCash } from './drawer';
import { SALARY_MONTH_SQL, salaryMonthValues } from './staffData';
import { COMMAND_HELP, matching, parseCommand, type AssistantStore, type PendingChange } from './assistantCommands';
import { calculate } from './calculator';
import { findSkill } from './skills';
import { amountChoices, topicChoices } from './assistantChoices';
import type { PrimaryTab, Product } from './store';

export type AssistantAction =
  | { label: string; type: 'tab'; tab: PrimaryTab }
  | { label: string; type: 'account'; page: 'backup' | 'ai' }
  | { label: string; type: 'remind'; name: string; phone: string; amountRupees: number }
  | { label: string; type: 'share'; text: string }
  /** Asks again with this text, for example after picking one of two matching names */
  | { label: string; type: 'ask'; question: string; areas?: Area[] }
  /** Opens another assistant and asks it this */
  | { label: string; type: 'switch'; assistant: AssistantId; question: string }
  /** Opens the browser. The words leave the phone, so it only runs when tapped. */
  | { label: string; type: 'web'; query: string }
  /** Opens WhatsApp with an order for a supplier */
  | { label: string; type: 'order'; phone: string; text: string }
  /** Starts a message for the owner to finish */
  | { label: string; type: 'write'; insert: string }
  | { label: string; type: 'supplierBill' | 'productPhoto'; uri: string };

export interface AssistantAnswer {
  text: string;
  /** Which records the answer was read from, shown under it. */
  source?: string;
  actions?: AssistantAction[];
  /** A change to save, only after the owner confirms it */
  confirm?: PendingChange;
  /** Nothing matched, so this only offers what can be asked. Local AI may still understand it. */
  isUnsure?: boolean;
  /** The part of the shop it is about. None means any assistant may give it. */
  areas?: Area[];
  /** A list of what can be asked, which each assistant replaces with its own */
  isHelp?: boolean;
  /** Worked out by the calculator, so a model must not answer it */
  isSum?: boolean;
  /** An AI reply that became too long, so its end is missing */
  isCut?: boolean;
}

const stockOptions: AssistantAction[] = [
  { label: 'Show low stock items', type: 'ask', question: 'Which items are low on stock?' },
  { label: 'View all stock', type: 'tab', tab: 'Inventory' },
];

const HELP: AssistantAnswer = {
  text: 'I can answer questions about stock, prices, sales, bills, profit, expenses, GST, udhar, supplier dues, staff, the cash drawer and backups. I can also make changes. Ask "What can you change?" to see how.',
};

/** Which part of the shop each kind of record belongs to, by the source shown under an answer */
const SOURCE_AREAS: Record<string, Area[]> = {
  bills: ['bills'],
  products: ['stock'],
  'products (prices before GST)': ['stock'],
  'stock levels': ['stock'],
  'Khata, suppliers': ['khata'],
  'Khata, customers': ['khata'],
  'cash drawer': ['cash'],
  'staff records': ['staff'],
  'expenses and salaries': ['cash', 'business'],
  'bills and purchases': ['business'],
  'bills, expenses and salaries': ['business'],
  'completed bills': ['bills', 'business'],
};

type Period = { label: string; start: number; end: number };

/** Returns null when a period is named that we do not support, so we never answer for the wrong dates. */
function parsePeriod(q: string, fallback: 'today' | 'month'): Period | null {
  const now = new Date();
  const day = (offset: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset).getTime();
  const tomorrow = day(1);
  const month: Period = {
    label: 'this month',
    start: new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
    end: tomorrow,
  };
  if (/\b(yesterday|kal)\b/.test(q)) return { label: 'yesterday', start: day(-1), end: day(0) };
  if (/\b(today|aaj)\b/.test(q)) return { label: 'today', start: day(0), end: tomorrow };
  const sinceMonday = (now.getDay() + 6) % 7;
  if (/\bthis week\b/.test(q)) return { label: 'this week', start: day(-sinceMonday), end: tomorrow };
  if (/\b(last|pichle) (week|hafte)\b/.test(q))
    return { label: 'last week', start: day(-sinceMonday - 7), end: day(-sinceMonday) };
  if (/\b(last|pichle) (month|mahine)\b/.test(q)) {
    return {
      label: 'last month',
      start: new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime(),
      end: month.start,
    };
  }
  const lastDays = parseInt(q.match(/\blast (\d{1,3}) days?\b/)?.[1] || '0', 10);
  if (lastDays) return { label: `in the last ${lastDays} days`, start: day(1 - lastDays), end: tomorrow };
  if (/\b(this year|is saal)\b/.test(q)) {
    const startYear = now.getFullYear() - (now.getMonth() < 3 ? 1 : 0);
    return { label: 'this financial year', start: new Date(startYear, 3, 1).getTime(), end: tomorrow };
  }
  if (/\b(this month|is mahine)\b/.test(q)) return month;
  if (
    /\b(last|previous|pichl\w*|year|saal|week|month|quarter|days?|\d+ (din|weeks?|months?|years?|saal|mahine)|20\d\d|\d{1,2} \d{1,2}|jan\w*|feb\w*|march|april|may|june|july|aug\w*|sept?\w*|oct\w*|nov\w*|dec\w*|(mon|tues|wednes|thurs|fri|satur|sun)day)\b/.test(
      q,
    )
  ) {
    return null;
  }
  return fallback === 'month' ? month : { label: 'today', start: day(0), end: tomorrow };
}

const UNSUPPORTED_PERIOD: AssistantAnswer = {
  text: 'I can only look up today, yesterday, this or last week, this or last month, the last few days (such as "last 7 days") or this year. For other dates, open Reports.',
  actions: [{ label: 'Open Reports', type: 'tab', tab: 'Analytics' }],
};

const list = (rows: string[], max = 5) =>
  rows
    .slice(0, max)
    .map((r) => `• ${r}`)
    .join('\n') + (rows.length > max ? `\n...and ${rows.length - max} more` : '');

const SALE_FILTER = "transaction_type IN ('SALE', 'RETURN') AND status IN ('COMPLETED', 'Paid') AND is_deleted = 0";

const areasOfRecords = (isPerson: boolean, isStaff: boolean, isItem: boolean): Area[] => [
  ...(isPerson ? ['khata' as const] : []),
  ...(isStaff ? ['staff' as const] : []),
  ...(isItem ? ['stock' as const] : []),
];

/** What is on record for a customer, supplier, staff member or product, when the message is only their name. */
async function describeByName(
  text: string,
  db: SQLite.SQLiteDatabase,
  store: AssistantStore,
  exact: boolean,
): Promise<AssistantAnswer | null> {
  const staff = await db.getAllAsync<{
    id: string;
    name: string;
    role: string;
    salary_type: string;
    base_salary: number;
  }>('SELECT id, name, role, salary_type, base_salary FROM staff WHERE is_active = 1');
  const name = text.trim().toLowerCase();
  const pick = <T extends { name: string }>(rows: T[], code?: (row: T) => string) =>
    exact ? rows.filter((r) => r.name.trim().toLowerCase() === name) : matching(rows, text, code);
  const people = [
    ...pick(store.customers).map((c) => ({ ...c, isCustomer: true })),
    ...pick(store.suppliers).map((s) => ({ ...s, isCustomer: false })),
  ];
  const workers = pick(staff);
  const items = pick(store.products, (p) => p.sku);
  const names = [...new Set([...people, ...workers, ...items].map((r) => r.name))];
  if (!names.length) return null;
  if (names.length > 1) {
    return {
      text: `Which one do you mean?${names.length > 6 ? ' Here are the first 6.' : ''}`,
      actions: names.slice(0, 6).map((n) => {
        const has = (rows: { name: string }[]) => rows.some((r) => r.name === n);
        return {
          label: n,
          type: 'ask',
          question: n,
          areas: areasOfRecords(has(people), has(workers), has(items)),
        };
      }),
    };
  }

  const parts: string[] = [];
  for (const person of people) {
    const type = person.isCustomer ? 'CUSTOMER' : 'SUPPLIER';
    const due = (await getContactBalances(db, type)).find((b) => b.id === person.id)?.calculatedBalance || 0;
    const entries = await db.getAllAsync<{ entry_type: string; amount: number; created_at: number }>(
      'SELECT entry_type, amount, created_at FROM ledger_entries WHERE contact_id = ? AND is_deleted = 0 ORDER BY created_at DESC LIMIT 3',
      [person.id],
    );
    const owed = person.isCustomer ? 'Owes you' : 'You owe';
    const rows = [
      due < 0 ? `Advance paid: ${rupees(-due)}` : `${owed}: ${rupees(due)}`,
      `Phone: ${person.phone || 'not given'}`,
      ...entries.map((e) => {
        const isPayment = e.entry_type === (person.isCustomer ? 'CREDIT' : 'DEBIT');
        const date = new Date(e.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
        return `${date}: ${isPayment ? 'paid' : person.isCustomer ? 'took credit of' : 'billed you'} ${rupees(e.amount)}`;
      }),
    ];
    parts.push(`${person.name}, ${person.isCustomer ? 'customer' : 'supplier'}\n${list(rows)}`);
  }
  for (const s of workers) {
    const today = localDateString();
    const row = await db.getFirstAsync<{ status: string | null; paid: number }>(
      `SELECT (SELECT status FROM staff_attendance WHERE staff_id = ? AND date = ?) AS status,
         (SELECT COALESCE(SUM(amount), 0) FROM ledger_entries
          WHERE staff_id = ? AND account_category = 'SALARY' AND is_deleted = 0 AND ${SALARY_MONTH_SQL}) AS paid`,
      [s.id, today, s.id, ...salaryMonthValues(today.slice(0, 7))],
    );
    const rows = [
      `Today: ${row?.status ? row.status.replace('_', ' ').toLowerCase() : 'not marked'}`,
      `Pay: ${rupees(s.base_salary)} per ${s.salary_type === 'DAILY' ? 'day' : 'month'}`,
      `Paid this month: ${rupees(row?.paid || 0)}`,
    ];
    parts.push(`${s.name}, ${s.role || 'staff'}\n${list(rows)}`);
  }
  for (const p of items) {
    const inRupees = (value: number) => rupees(Math.round(value * 100));
    const rows = [
      `Stock: ${p.stockQuantity} ${p.unit || 'pcs'} (reorder at ${p.reorderLevel})`,
      `Price before GST: ${inRupees(p.sellingPrice)}`,
      `Cost: ${inRupees(p.costPrice)}`,
    ];
    parts.push(`${p.name}, product\n${list(rows)}`);
  }
  const sources = [people.length && 'Khata', workers.length && 'staff records', items.length && 'products'].filter(
    Boolean,
  );
  return {
    text: parts.join('\n\n'),
    source: sources.join(', '),
    areas: areasOfRecords(!!people.length, !!workers.length, !!items.length),
    actions: people.length
      ? [{ label: 'Open Khata', type: 'tab', tab: 'Khata' }]
      : items.length
        ? [{ label: 'View Stock', type: 'tab', tab: 'Inventory' }]
        : undefined,
  };
}

/** Answers a plain-language question from this phone's own records. Nothing is sent anywhere. */
export async function answerQuestion(
  question: string,
  db: SQLite.SQLiteDatabase,
  store: AssistantStore,
): Promise<AssistantAnswer> {
  const wanted = findSkill(question, store.featureFlags);
  if (wanted) return { ...(await wanted.skill.run({ db, store, about: wanted.about })), areas: wanted.skill.areas };
  const answer = await readRecords(question, db, store);
  return { ...answer, areas: answer.areas ?? SOURCE_AREAS[answer.source || ''] };
}

async function readRecords(
  question: string,
  db: SQLite.SQLiteDatabase,
  store: AssistantStore,
): Promise<AssistantAnswer> {
  const command = await parseCommand(question, db, store);
  if (command) return command;
  const webQuery = question
    .trim()
    .match(/^(?:google|(?:web )?search)(?: (?:on )?(?:the )?(?:web|internet|google|online))?(?: for)? (.+)$/i)?.[1];
  if (webQuery) {
    return {
      text: `Search the web for "${webQuery}"? This opens your browser and sends these words to Google.`,
      actions: [{ label: 'Search the Web', type: 'web', query: webQuery }],
    };
  }
  const record = await describeByName(question, db, store, true);
  if (record) return record;
  const sum = calculate(question, [
    ...store.products.flatMap((p) => [p.name, p.sku]),
    ...store.invoices.map((inv) => inv.invoiceNumber),
  ]);
  if (sum) return { text: sum, isSum: true };
  const amount = await amountChoices(question, db, store);
  if (amount) return amount;
  const { products } = store;
  const q = question
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (/\bcan (you|i|u)\b.*\b(change|edit|delete|do)\b/.test(q) || /^(help|commands?)$/.test(q))
    return { text: COMMAND_HELP, isHelp: true };

  // A single bill, by its number
  const billNo = q.match(/\b(?:bill|invoice) (?:no |number )?(\d+)$/)?.[1];
  if (billNo) {
    const bill = store.invoices.find(
      (inv) => parseInt(inv.invoiceNumber.split(/[/-]/).pop() || '', 10) === parseInt(billNo, 10),
    );
    if (!bill) return { text: `I could not find bill ${billNo}.`, source: 'bills' };
    return {
      text:
        `Bill ${bill.invoiceNumber}, ${bill.date}\nCustomer: ${bill.customerName}\n` +
        `${list(
          bill.items.map((i) => `${i.name}: ${i.quantity}`),
          10,
        )}\nTotal: ${rupees(Math.round(bill.totalAmount * 100))}\n` +
        `Status: ${bill.khataAmount ? 'Udhar' : bill.status}`,
      source: 'bills',
    };
  }

  // Price of a named item
  const priced =
    q.match(/\b(?:price|rate|cost) (?:of|for) (.+)$/)?.[1] || q.match(/^(.+?) (?:ka |ki )?(?:price|rate|cost)\b/)?.[1];
  if (priced) {
    const words = priced.split(' ').filter((w) => !['what', 'is', 'the', 'my', 'selling'].includes(w));
    const found = words.length
      ? products.filter((p) => {
          const parts = `${p.name} ${p.sku}`.toLowerCase().split(/[^\p{L}\p{N}]+/u);
          return words.every((w) => parts.some((part) => part.startsWith(w)));
        })
      : [];
    if (!found.length)
      return { text: `I could not find an item matching "${priced}".`, source: 'products', actions: stockOptions };
    const inRupees = (value: number) => rupees(Math.round(value * 100));
    return {
      text: list(
        found.map(
          (p) =>
            `${p.name}: ${inRupees(p.sellingPrice)}, wholesale ${inRupees(p.wholesalePrice ?? p.sellingPrice)}, cost ${inRupees(p.costPrice)}`,
        ),
      ),
      source: 'products (prices before GST)',
    };
  }

  // Rank independently of each item's reorder threshold.
  if (
    /\b(least|lowest|fewest|minimum)\b/.test(q) &&
    /\b(stock|inventory|units left|quantity left)\b/.test(q) &&
    !/\b(sold|sales|selling|price|cost|reorder)\b/.test(q)
  ) {
    const item = products.reduce<Product | undefined>(
      (min, p) => (!min || p.stockQuantity < min.stockQuantity ? p : min),
      undefined,
    );
    return {
      text: item
        ? `Lowest stock: ${item.name}, ${item.stockQuantity} ${item.unit || 'pcs'} left.`
        : 'No products in stock records yet.',
      source: 'stock levels',
      actions: [{ label: 'View all stock', type: 'tab', tab: 'Inventory' }],
    };
  }

  // Stock of a named item: every word left after the filler words must appear in the name or SKU.
  // Checked first because item names can contain words like "top".
  let unknownItem = '';
  if (/\b(stock|left|available|kitna|kitne|how many)\b/.test(q)) {
    const filler = new Set(
      'how many much what which show is are the of in on for do we have stock left available kitna kitne hai ka ki ke our my pcs units items item low kam khatam out reorder restock mein bacha bache maal'.split(
        ' ',
      ),
    );
    const words = q.split(' ').filter((w) => !filler.has(w));
    const matches = (p: Product) => {
      const parts = `${p.name} ${p.sku}`.toLowerCase().split(/[^\p{L}\p{N}]+/u);
      return words.every((w) => parts.some((part) => part.startsWith(w)));
    };
    const found = words.length ? products.filter(matches) : [];
    if (found.length) {
      return {
        text: list(found.map((p) => `${p.name}: ${p.stockQuantity} ${p.unit || 'pcs'}`)),
        source: 'stock levels',
        actions: [{ label: 'View Stock', type: 'tab', tab: 'Inventory' }],
      };
    }
    unknownItem = words.join(' ');
  }

  if (/\b(backup|back up)\b/.test(q)) {
    const health = await checkBackupHealth(db);
    return {
      text:
        health.hoursElapsed === Infinity
          ? 'You have not made a backup yet.'
          : `Your last backup was ${health.hoursElapsed} hours ago.${health.isHealthy ? '' : ' It is time for a new one.'}`,
      source: 'backup history',
      actions: [{ label: 'Open Backup', type: 'account', page: 'backup' }],
    };
  }

  if (/\b(supplier|vendor|dena|payable)s?\b/.test(q)) {
    const due = (await getContactBalances(db, 'SUPPLIER')).filter((b) => b.calculatedBalance > 0);
    return {
      text: due.length
        ? `You owe ${rupees(due.reduce((sum, b) => sum + b.calculatedBalance, 0))} to suppliers:\n${list(
            due.map((b) => `${b.name}: ${rupees(b.calculatedBalance)}`),
          )}`
        : 'You have no supplier dues.',
      source: 'Khata, suppliers',
      actions: [{ label: 'Open Khata', type: 'tab', tab: 'Khata' }],
    };
  }

  if (/\b(udhar|udhaar|khata|owes?|dues?|overdue|lena|credit|balance)\b/.test(q)) {
    const balances = await getContactBalances(db, 'CUSTOMER');
    const asked = q.split(' ');
    const named = balances.filter((b) =>
      b.name
        .toLowerCase()
        .split(/\s+/)
        .some((part) => part.length > 2 && asked.includes(part)),
    );
    if (named.length) {
      return {
        text: list(
          named.map((b) =>
            b.calculatedBalance > 0
              ? `${b.name} owes ${rupees(b.calculatedBalance)}`
              : b.calculatedBalance < 0
                ? `${b.name} has paid ${rupees(-b.calculatedBalance)} in advance`
                : `${b.name} owes nothing`,
          ),
        ),
        source: 'Khata, customers',
        actions: [{ label: 'Open Khata', type: 'tab', tab: 'Khata' }],
      };
    }
    const due = balances.filter((b) => b.calculatedBalance > 0);
    if (!due.length) return { text: 'No customer has udhar pending.', source: 'Khata, customers' };
    const top = due[0];
    return {
      text: `${rupees(due.reduce((sum, b) => sum + b.calculatedBalance, 0))} is pending from ${due.length} ${
        due.length === 1 ? 'customer' : 'customers'
      }:\n${list(due.map((b) => `${b.name}: ${rupees(b.calculatedBalance)}`))}${
        /\boverdue\b/.test(q) ? '\n\nKhata has no due dates, so this is everyone with a balance.' : ''
      }`,
      source: 'Khata, customers',
      actions: [
        {
          label: `Remind ${top.name}`,
          type: 'remind',
          name: top.name,
          phone: top.phone,
          amountRupees: top.calculatedBalance / 100,
        },
        { label: 'Open Khata', type: 'tab', tab: 'Khata' },
      ],
    };
  }

  if (/\b(drawer|till|galla)\b/.test(q)) {
    const drawer = await getDrawerCash(db);
    const actions: AssistantAction[] = [{ label: 'Open Cash Drawer', type: 'tab', tab: 'Register' }];
    if (!drawer) return { text: 'The cash drawer is not open right now.', source: 'cash drawer', actions };
    return {
      text: `The drawer should have ${rupees(drawer.expected)} in cash.`,
      source: 'cash drawer',
      actions,
    };
  }

  if (/\b(staff|labou?rs?|employees?|workers?|attendance|present|absent|salary|salaries|wages?)\b/.test(q)) {
    const today = localDateString();
    const staff = await db.getAllAsync<{ name: string; status: string | null; advance: number }>(
      `SELECT s.name, a.status,
         (SELECT COALESCE(SUM(amount), 0) FROM ledger_entries
          WHERE staff_id = s.id AND account_category = 'SALARY' AND is_deleted = 0 AND ${SALARY_MONTH_SQL}) AS advance
       FROM staff s LEFT JOIN staff_attendance a ON a.staff_id = s.id AND a.date = ?
       WHERE s.is_active = 1 ORDER BY s.created_at`,
      [...salaryMonthValues(today.slice(0, 7)), today],
    );
    if (!staff.length) return { text: 'You have not added any staff yet.', source: 'staff records' };
    const label: Record<string, string> = { PRESENT: 'present', HALF_DAY: 'half day', ABSENT: 'absent' };
    return {
      text: `Staff today:\n${list(
        staff.map(
          (s) =>
            `${s.name}: ${label[s.status || ''] || 'not marked'}${s.advance ? `, paid ${rupees(s.advance)} this month` : ''}`,
        ),
        20,
      )}`,
      source: 'staff records',
    };
  }

  if (/\b(profit|loss|munafa|accounts?|accounting|hisab|expenses?|kharcha|spent|spend|gst|tax)\b/.test(q)) {
    const period = parsePeriod(q, 'month');
    if (!period) return UNSUPPORTED_PERIOD;
    const range = [period.start, period.end];
    const actions: AssistantAction[] = [{ label: 'Open Accounts', type: 'tab', tab: 'Accounting' }];
    const spent = await db.getFirstAsync<{ expenses: number; salaries: number }>(
      `SELECT COALESCE(SUM(CASE WHEN account_category = 'EXPENSE' THEN amount END), 0) AS expenses,
              COALESCE(SUM(CASE WHEN account_category = 'SALARY' THEN amount END), 0) AS salaries
       FROM ledger_entries WHERE is_deleted = 0 AND created_at >= ? AND created_at < ?`,
      range,
    );
    const expenses = spent?.expenses || 0;
    const salaries = spent?.salaries || 0;
    if (/\b(expenses?|kharcha|spent|spend)\b/.test(q)) {
      return {
        text: `You spent ${rupees(expenses + salaries)} ${period.label}:\n• Expenses: ${rupees(expenses)}\n• Staff: ${rupees(salaries)}`,
        source: 'expenses and salaries',
        actions,
      };
    }
    const totals = await db.getFirstAsync<{ sales: number; tax: number; input: number }>(
      `SELECT COALESCE(SUM(CASE WHEN ${SALE_FILTER} THEN total_amount END), 0) AS sales,
              COALESCE(SUM(CASE WHEN ${SALE_FILTER} THEN tax_amount END), 0) AS tax,
              COALESCE(SUM(CASE WHEN transaction_type = 'PURCHASE' AND status = 'COMPLETED' AND is_deleted = 0 THEN tax_amount END), 0) AS input
       FROM transactions WHERE created_at >= ? AND created_at < ?`,
      range,
    );
    if (/\b(gst|tax)\b/.test(q)) {
      const saved = await db.getFirstAsync<{ value: string }>(
        "SELECT value FROM app_config WHERE key = 'business_profile'",
      );
      // GST paid on purchases can only be claimed by a store with a GSTIN
      const hasGst = !saved?.value || chargesGst(JSON.parse(saved.value));
      const net = (totals?.tax || 0) - (hasGst ? totals?.input || 0 : 0);
      return {
        text:
          `GST ${period.label}:\n• On sales: ${rupees(totals?.tax || 0)}\n• Paid on purchases: ${rupees(totals?.input || 0)}\n` +
          `• ${net >= 0 ? 'To pay' : 'Extra GST paid, use it next time'}: ${rupees(Math.abs(net))}\n\n` +
          (hasGst
            ? 'Check with your CA before filing.'
            : 'Your store has no GSTIN, so new bills charge no GST and GST you paid cannot be claimed.'),
        source: 'bills and purchases',
        actions,
      };
    }
    const cost = await db.getFirstAsync<{ cost: number; noCost: number }>(
      `SELECT COALESCE(SUM(ti.unit_cost_snapshot * ti.quantity), 0) AS cost, ${NO_COST_SALES} AS noCost
       FROM transaction_items ti JOIN transactions t ON ti.transaction_id = t.id
       WHERE t.transaction_type IN ('SALE', 'RETURN') AND t.status IN ('COMPLETED', 'Paid') AND t.is_deleted = 0
         AND t.created_at >= ? AND t.created_at < ?`,
      range,
    );
    const net = (totals?.sales || 0) - (cost?.cost || 0) - expenses - salaries;
    return {
      text:
        `${net >= 0 ? 'Profit' : 'Loss'} ${period.label}: ${rupees(Math.abs(net))}\n• Sales before GST: ${rupees(totals?.sales || 0)}\n` +
        `• Cost of items sold: ${rupees(cost?.cost || 0)}\n• Expenses: ${rupees(expenses)}\n• Staff: ${rupees(salaries)}` +
        (cost?.noCost ? `\n\n${noCostNote(cost.noCost)}` : ''),
      source: 'bills, expenses and salaries',
      actions,
    };
  }

  if (/\b(top|best|most|fastest|zyada)\b/.test(q)) {
    const period = parsePeriod(q, 'month');
    if (!period) return UNSUPPORTED_PERIOD;
    const limit = Math.min(20, Math.max(1, parseInt(q.match(/\b(?:top|best) (\d+)\b/)?.[1] || '5', 10)));
    const rows = await db.getAllAsync<{ name: string; qty: number }>(
      `SELECT ti.item_name_snapshot AS name, SUM(ti.quantity) AS qty
       FROM transaction_items ti JOIN transactions t ON ti.transaction_id = t.id
       WHERE t.transaction_type IN ('SALE', 'RETURN') AND t.status IN ('COMPLETED', 'Paid') AND t.is_deleted = 0
         AND t.created_at >= ? AND t.created_at < ?
       GROUP BY ti.item_id HAVING qty > 0 ORDER BY qty DESC LIMIT ?`,
      [period.start, period.end, limit],
    );
    return {
      text: rows.length
        ? `Top sellers ${period.label}:\n${list(
            rows.map((r) => `${r.name}: ${r.qty} sold`),
            limit,
          )}`
        : `No sales ${period.label}.`,
      source: 'completed bills',
      actions: [{ label: 'Open Reports', type: 'tab', tab: 'Analytics' }],
    };
  }

  if (/\b(low|reorder|restock|kam|khatam|out of stock)\b/.test(q)) {
    const low = products
      .filter((p) => p.stockQuantity <= p.reorderLevel)
      .sort((a, b) => a.stockQuantity - b.stockQuantity);
    if (!low.length) return { text: 'Nothing is low. Every item has enough stock.', source: 'stock levels' };
    const rows = low.map((p) => `${p.name}: ${p.stockQuantity} ${p.unit || 'pcs'} left (reorder at ${p.reorderLevel})`);
    return {
      text: `${low.length} ${low.length === 1 ? 'item is' : 'items are'} low on stock:\n${list(rows)}`,
      source: 'stock levels',
      actions: [
        { label: 'View Stock', type: 'tab', tab: 'Inventory' },
        { label: 'Share List', type: 'share', text: `*Items to order*\n${list(rows, rows.length)}` },
      ],
    };
  }

  if (/\b(analytics|sales?|sold|sell|collect\w*|cash|upi|earn\w*|bikri|bika|kamai|revenue|bills?)\b/.test(q)) {
    const period = parsePeriod(q, /\banalytics\b/.test(q) ? 'month' : 'today');
    if (!period) return UNSUPPORTED_PERIOD;
    const row = await db.getFirstAsync<{
      bills: number;
      returned: number;
      total: number;
      cash: number;
      upi: number;
      khata: number;
    }>(
      `SELECT COALESCE(SUM(transaction_type = 'SALE'), 0) AS bills,
              COALESCE(SUM(CASE WHEN transaction_type = 'RETURN' THEN -net_payable END), 0) AS returned,
              COALESCE(SUM(net_payable), 0) AS total, COALESCE(SUM(cash_paid), 0) AS cash,
              COALESCE(SUM(upi_paid), 0) AS upi, COALESCE(SUM(khata_added), 0) AS khata
       FROM transactions WHERE ${SALE_FILTER} AND created_at >= ? AND created_at < ?`,
      [period.start, period.end],
    );
    if (!row?.bills && !row?.returned) return { text: `No sales ${period.label}.`, source: 'completed bills' };
    return {
      text:
        `You made ${row.bills} ${row.bills === 1 ? 'bill' : 'bills'} ${period.label} worth ${rupees(row.total)} (with GST):\n` +
        `• Cash: ${rupees(row.cash)}\n• UPI: ${rupees(row.upi)}\n• On udhar: ${rupees(row.khata)}\n` +
        `${row.returned ? `• Returns, already taken off: ${rupees(row.returned)}\n` : ''}\n` +
        'This counts bills only, not old udhar paid back.',
      source: 'completed bills',
      actions: [{ label: 'Open Reports', type: 'tab', tab: 'Analytics' }],
    };
  }

  if (unknownItem) {
    return {
      text: `I could not find an item matching "${unknownItem}".`,
      source: 'stock levels',
      actions: stockOptions,
    };
  }

  return (
    (await describeByName(question, db, store, false)) || {
      // A word or two is a subject we do not know, so the choices say more than the long help
      text: q.split(' ').length <= 3 ? 'What would you like to know?' : HELP.text,
      actions: [...topicChoices(store), { label: 'Search the Web', type: 'web', query: question.trim() }],
      isUnsure: true,
    }
  );
}
