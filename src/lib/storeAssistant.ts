import * as SQLite from 'expo-sqlite';
import { getContactBalances } from './khataEngine';
import { checkBackupHealth } from './watchdog';
import { rupees } from './shareSummary';
import type { PrimaryTab, Product } from './store';

export type AssistantAction =
  | { label: string; type: 'tab'; tab: PrimaryTab; subRoute?: 'Accounting' | 'Analytics' | 'Settings' }
  | { label: string; type: 'remind'; name: string; phone: string; amountRupees: number }
  | { label: string; type: 'share'; text: string };

export interface AssistantAnswer {
  text: string;
  /** Which records the answer was read from, shown under it. */
  source?: string;
  actions?: AssistantAction[];
}

export const SUGGESTED_QUESTIONS = [
  'Which items are low on stock?',
  'How much did we collect yesterday?',
  'Who has udhar pending?',
  'What sold the most this month?',
];

const HELP: AssistantAnswer = {
  text: 'I can answer questions about low stock, stock of an item, sales and collections, pending udhar, supplier dues, top sellers and backups. Try one of the suggestions below.',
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
  if (/\bthis week\b/.test(q)) return { label: 'this week', start: day(-((now.getDay() + 6) % 7)), end: tomorrow };
  if (/\b(this month|is mahine)\b/.test(q)) return month;
  if (
    /\b(last|previous|pichl\w*|year|saal|week|month|quarter|days?|\d+ (din|weeks?|months?|years?|saal|mahine)|20\d\d|\d{1,2} \d{1,2}|jan\w*|feb\w*|march|april|may|june|july|aug\w*|sept?\w*|oct\w*|nov\w*|dec\w*|(mon|tues|wednes|thurs|fri|satur|sun)day)\b/.test(q)
  ) {
    return null;
  }
  return fallback === 'month' ? month : { label: 'today', start: day(0), end: tomorrow };
}

const UNSUPPORTED_PERIOD: AssistantAnswer = {
  text: 'I can only look up today, yesterday, this week or this month. For other dates, open Business Analytics.',
  actions: [{ label: 'Open Analytics', type: 'tab', tab: 'Hub', subRoute: 'Analytics' }],
};

const list = (rows: string[], max = 5) =>
  rows.slice(0, max).map((r) => `• ${r}`).join('\n') + (rows.length > max ? `\n...and ${rows.length - max} more` : '');

const SALE_FILTER = "transaction_type = 'SALE' AND status IN ('COMPLETED', 'Paid') AND is_deleted = 0";

/** Answers a plain-language question from this phone's own records. Nothing is sent anywhere. */
export async function answerQuestion(
  question: string,
  db: SQLite.SQLiteDatabase,
  products: Product[]
): Promise<AssistantAnswer> {
  const q = question.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

  // Stock of a named item: every word left after the filler words must appear in the name or SKU.
  // Checked first because item names can contain words like "top".
  let unknownItem = '';
  if (/\b(stock|left|available|kitna|kitne|how many)\b/.test(q)) {
    const filler = new Set('how many much what which show is are the of in on for do we have stock left available kitna kitne hai ka ki ke our my pcs units items item low kam khatam out reorder restock'.split(' '));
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
          ? 'No backup recorded yet.'
          : `Your last backup was ${health.hoursElapsed} hours ago.${health.isHealthy ? '' : ' It is time for a new one.'}`,
      source: 'backup history',
      actions: [{ label: 'Open Settings', type: 'tab', tab: 'Hub', subRoute: 'Settings' }],
    };
  }

  if (/\b(supplier|vendor|dena|payable)s?\b/.test(q)) {
    const due = (await getContactBalances(db, 'SUPPLIER')).filter((b) => b.calculatedBalance > 0);
    return {
      text: due.length
        ? `You owe ${rupees(due.reduce((sum, b) => sum + b.calculatedBalance, 0))} to suppliers:\n${list(
            due.map((b) => `${b.name}: ${rupees(b.calculatedBalance)}`)
          )}`
        : 'You have no supplier dues.',
      source: 'Khata, suppliers',
      actions: [{ label: 'Open Khata', type: 'tab', tab: 'Khata' }],
    };
  }

  if (/\b(udhar|udhaar|khata|owes?|dues?|overdue|lena|credit)\b/.test(q)) {
    const due = (await getContactBalances(db, 'CUSTOMER')).filter((b) => b.calculatedBalance > 0);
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
        { label: `Remind ${top.name}`, type: 'remind', name: top.name, phone: top.phone, amountRupees: top.calculatedBalance / 100 },
        { label: 'Open Khata', type: 'tab', tab: 'Khata' },
      ],
    };
  }

  if (/\b(drawer|till|galla)\b/.test(q)) {
    return {
      text: 'The Register screen shows the live cash expected in your drawer.',
      actions: [{ label: 'Open Register', type: 'tab', tab: 'Register' }],
    };
  }

  if (/\b(top|best|most|fastest|zyada)\b/.test(q)) {
    const period = parsePeriod(q, 'month');
    if (!period) return UNSUPPORTED_PERIOD;
    const limit = Math.min(20, Math.max(1, parseInt(q.match(/\b(?:top|best) (\d+)\b/)?.[1] || '5', 10)));
    const rows = await db.getAllAsync<{ name: string; qty: number }>(
      `SELECT ti.item_name_snapshot AS name, SUM(ti.quantity) AS qty
       FROM transaction_items ti JOIN transactions t ON ti.transaction_id = t.id
       WHERE t.transaction_type = 'SALE' AND t.status IN ('COMPLETED', 'Paid') AND t.is_deleted = 0
         AND t.created_at >= ? AND t.created_at < ?
       GROUP BY ti.item_id ORDER BY qty DESC LIMIT ?`,
      [period.start, period.end, limit]
    );
    return {
      text: rows.length
        ? `Top sellers ${period.label}:\n${list(rows.map((r) => `${r.name}: ${r.qty} sold`), limit)}`
        : `No sales recorded ${period.label}.`,
      source: 'completed bills',
      actions: [{ label: 'Open Analytics', type: 'tab', tab: 'Hub', subRoute: 'Analytics' }],
    };
  }

  if (/\b(low|reorder|restock|kam|khatam|out of stock)\b/.test(q)) {
    const low = products.filter((p) => p.stockQuantity <= p.reorderLevel).sort((a, b) => a.stockQuantity - b.stockQuantity);
    if (!low.length) return { text: 'Nothing is low. Every item is above its reorder level.', source: 'stock levels' };
    const rows = low.map((p) => `${p.name}: ${p.stockQuantity} ${p.unit || 'pcs'} left (reorder at ${p.reorderLevel})`);
    return {
      text: `${low.length} ${low.length === 1 ? 'item is' : 'items are'} at or below reorder level:\n${list(rows)}`,
      source: 'stock levels',
      actions: [
        { label: 'View Stock', type: 'tab', tab: 'Inventory' },
        { label: 'Share List', type: 'share', text: `*Items to reorder*\n${list(rows, rows.length)}` },
      ],
    };
  }

  if (/\b(sales?|sold|sell|collect\w*|cash|upi|earn\w*|bikri|kamai|revenue|bills?)\b/.test(q)) {
    const period = parsePeriod(q, 'today');
    if (!period) return UNSUPPORTED_PERIOD;
    const row = await db.getFirstAsync<{ bills: number; total: number; cash: number; upi: number; khata: number }>(
      `SELECT COUNT(*) AS bills, COALESCE(SUM(net_payable), 0) AS total, COALESCE(SUM(cash_paid), 0) AS cash,
              COALESCE(SUM(upi_paid), 0) AS upi, COALESCE(SUM(khata_added), 0) AS khata
       FROM transactions WHERE ${SALE_FILTER} AND created_at >= ? AND created_at < ?`,
      [period.start, period.end]
    );
    if (!row?.bills) return { text: `No sales recorded ${period.label}.`, source: 'completed bills' };
    return {
      text:
        `You made ${row.bills} ${row.bills === 1 ? 'bill' : 'bills'} ${period.label} worth ${rupees(row.total)} (incl. GST):\n` +
        `• Cash: ${rupees(row.cash)}\n• UPI: ${rupees(row.upi)}\n• On udhar: ${rupees(row.khata)}\n\n` +
        'This counts bills only, not old udhar paid back.',
      source: 'completed bills',
      actions: [{ label: 'Open Analytics', type: 'tab', tab: 'Hub', subRoute: 'Analytics' }],
    };
  }

  if (unknownItem) {
    return { text: `I could not find an item matching "${unknownItem}".`, source: 'stock levels' };
  }

  return HELP;
}
