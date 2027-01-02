import type { Area } from './assistants';
import { isMadeToOrder, stockProblem } from './sellable';
import { getOpenShiftId } from './counterData';
import { loadStaffForDate, recordSalaryPayment, salaryDate, salaryMonthName } from './staffData';
import { fromHinglish } from './hinglishCommands';
import { closeNames } from './soundsLike';
import type * as SQLite from 'expo-sqlite';
import type { AssistantAction, AssistantAnswer } from './storeAssistant';
import type { Customer, Product, Supplier, useAppStore } from './store';
import { resolveAtomicBOM, unitCost } from './bomEngine';
import { calculateCartTotals } from './cartTotals';
import { ALL_INDIAN_GST_SLABS, chargesGst, getBillRates } from './taxEngine';
import { executeBulletproofCheckout } from './checkoutEngine';
import { generateUUID } from './db';
import { getContactBalances, recordKhataCredit, recordKhataPayment } from './khataEngine';
import { resolveItemPrice } from './pricingEngine';
import { rupees } from './shareSummary';
import { localDateString } from './utils';

export type AssistantStore = ReturnType<typeof useAppStore>;

/** A change waiting for the owner's yes. Nothing is saved until run() is called. */
export interface PendingChange {
  title: string;
  lines: string[];
  confirmLabel: string;
  isDelete?: boolean;
  run: () => Promise<string>;
}

type Mode = 'CASH' | 'UPI' | 'BANK';
type StaffMember = { id: string; name: string; salary_type: string; base_salary: number };

/** Ends a command early with a message, such as a question back to the owner. */
class Reply extends Error {
  constructor(public answer: AssistantAnswer) {
    super(answer.text);
  }
}
const stop = (text: string, actions?: AssistantAction[]): never => {
  throw new Reply({ text, actions });
};

export const COMMAND_HELP =
  'I can make these changes. I always ask you to confirm first. Type / to see every option.\n' +
  '• add 10 3D TOP\n• set 3D TOP price to 400\n• add product Bell price 80 cost 50 stock 20\n' +
  '• sell 2 3D TOP to Ravi upi\n• mark bill 12 paid\n' +
  '• add customer Ravi 9876543210\n• give Ravi 500 credit\n• received 200 from Ravi cash\n• pay supplier Apex 1000 upi\n' +
  '• add expense 150 tea cash\n• mark Asha present\n• advance 500 to Asha cash\n' +
  '• delete product Bell\n• delete last expense';

export const WRITE_VERB =
  /^(add|new|create|remove|reduce|set|change|update|rename|sell|make|mark|give|got|received?|pay|paid|spent|log|advance|delete|undo|clear|erase|cancel|restore)\b/i;

export const wordsOf = (s: string) =>
  s
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

export function matching<T extends { name: string }>(rows: T[], query: string, code?: (row: T) => string): T[] {
  const q = query.trim().toLowerCase();
  const exact = rows.filter((r) => r.name.trim().toLowerCase() === q || code?.(r).toLowerCase() === q);
  if (exact.length) return exact;
  const words = wordsOf(query);
  if (!words.length) return [];
  return rows.filter((r) => {
    const parts = wordsOf(`${r.name} ${code?.(r) || ''}`);
    return words.every((w) => parts.some((p) => p.startsWith(w)));
  });
}

const positive = (value: string) => {
  const n = parseFloat(value);
  if (!(n > 0) || n > 1e8) stop('Please use an amount greater than zero.');
  return n;
};
const wholeNumber = (value: string) => {
  if (!/^\d{1,7}$/.test(value)) stop('Please use a whole number for the quantity.');
  return parseInt(value, 10);
};
const paise = (value: string) => Math.round(positive(value) * 100);
const money = (value: number) => rupees(Math.round(value * 100));

/**
 * Turns a typed command into a change the owner can confirm.
 * Returns null when the text is not a command, so it can be answered as a question.
 */
export async function parseCommand(
  raw: string,
  db: SQLite.SQLiteDatabase,
  store: AssistantStore,
): Promise<AssistantAnswer | null> {
  const words = raw
    .replace(/₹|\brs\.?(?=\s|\d)|\brupees?\b/gi, ' ')
    .replace(/(\d),(?=\d{2,3}\b)/g, '$1')
    .replace(/[?!.\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^please /i, '');
  const text = WRITE_VERB.test(words) ? words : fromHinglish(words);
  try {
    const confirm = await buildChange(text, db, store);
    // "delete Bell" only shows what Bell is once it is found
    if (confirm) return { text: confirm.title, confirm, areas: areasOfCommand(text) ?? areasOfCommand(confirm.title) };
  } catch (err) {
    if (err instanceof Reply)
      return {
        ...err.answer,
        areas: areasOfCommand(text),
        actions: err.answer.actions?.map((a) => (a.type === 'ask' ? { ...a, areas: areasOfCommand(a.question) } : a)),
      };
    throw err;
  }
  return WRITE_VERB.test(text)
    ? { text: `I did not understand that change, so nothing was saved.\n\n${COMMAND_HELP}`, isHelp: true }
    : null;
}

/** Which part of the shop a command is about, from its own words. None when it could be any. */
export function areasOfCommand(text: string): Area[] | undefined {
  const t = text.toLowerCase();
  const kind = t.match(/^(?:delete|rename) (product|item|customer|supplier|staff)\b/)?.[1];
  if (/^(?:delete|clear|erase|remove|reset) (?:all|everything|every)\b|^restore\b/.test(t)) return undefined;
  if (/^(?:delete|undo|remove) (?:the )?last expense\b|^(?:add|log|new|record) .*\bexpense\b|^spent\b/.test(t))
    return ['cash'];
  if (kind) return kind === 'staff' ? ['staff'] : kind === 'product' || kind === 'item' ? ['stock'] : ['khata'];
  if (
    /^(?:sell|bill|mark (?:bill|invoice)|(?:make|create) |(?:delete|cancel|remove|undo) (?:the )?(?:last )?(?:bill|invoice|sale)\b)/.test(
      t,
    )
  )
    return ['bills'];
  if (/^(?:add|new|create) staff\b|\b(?:salary|advance)\b|^mark .+ (?:present|absent|half ?day)\b/.test(t))
    return ['staff'];
  if (
    /^(?:give|got|received?|pay|paid)\b|\b(?:credit|udhar|khata|customer|supplier|phone)\b|^(?:delete|undo|remove) (?:the )?last\b/.test(
      t,
    )
  )
    return ['khata'];
  return /^(?:add|remove|set|change|update|rename|new|increase|decrease|reduce)\b/.test(t) ? ['stock'] : undefined;
}

async function buildChange(
  text: string,
  db: SQLite.SQLiteDatabase,
  store: AssistantStore,
): Promise<PendingChange | null> {
  const { products, customers, suppliers, invoices, featureFlags, businessProfile, businessConfig } = store;
  let m: RegExpMatchArray | null;
  const is = (pattern: RegExp) => (m = text.match(pattern)) !== null;
  const g = (i: number) => (m?.[i] || '').trim();

  const choose = <T extends { name: string }>(
    found: T[],
    query: string,
    kind: string,
    all: { name: string }[] = [],
  ): T => {
    if (found.length === 1) return found[0];
    const at = text.toLowerCase().lastIndexOf(query.toLowerCase());
    const withName = (name: string) => ({
      label: name,
      type: 'ask' as const,
      question: text.slice(0, at) + name + text.slice(at + query.length),
    });
    if (!found.length) {
      const close = closeNames(
        query,
        all.map((row) => row.name),
      );
      return stop(
        `I could not find a ${kind} called "${query}". Nothing was changed.`,
        close.length ? close.map(withName) : undefined,
      );
    }
    const names = [...new Set(found.map((f) => f.name))];
    if (names.length < found.length) {
      return stop(`More than one ${kind} is called "${names[0]}". Please change it from its own screen.`);
    }
    return stop(
      `Which ${kind} do you mean?${names.length > 6 ? ' Here are the first 6.' : ''}`,
      names.slice(0, 6).map(withName),
    );
  };
  const product = (q: string) =>
    choose<Product>(
      matching(products, q, (p) => p.sku),
      q,
      'product',
      products,
    );
  const customer = (q: string) => choose<Customer>(matching(customers, q), q, 'customer', customers);
  const supplier = (q: string) =>
    choose<Supplier>(
      matching(suppliers, q, (s) => s.company || ''),
      q,
      'supplier',
      suppliers,
    );
  const allStaff = () =>
    db.getAllAsync<StaffMember>('SELECT id, name, salary_type, base_salary FROM staff WHERE is_active = 1');
  const staffMember = async (q: string) => {
    const staff = await allStaff();
    return choose(matching(staff, q), q, 'staff member', staff);
  };

  const askMode = (modes: string[]): never =>
    stop(
      'How was it paid?',
      modes.map((mode) => ({
        label: mode === 'upi' ? 'UPI' : mode[0].toUpperCase() + mode.slice(1),
        type: 'ask',
        question: `${text} ${mode}`,
      })),
    );
  /** Splits a payment mode off the end. Asks for it when it is missing. */
  const withMode = (rest: string): { rest: string; mode: Mode } => {
    const found = rest.match(/^(.*?)\s*\b(?:(?:by|in|via|through|with|from) )?(cash|upi|bank)$/i);
    if (!found) return askMode(['cash', 'upi', 'bank']);
    return { rest: found[1].trim(), mode: found[2].toUpperCase() as Mode };
  };
  const needOpenDrawer = async (mode: string) => {
    if (mode !== 'CASH' || !featureFlags.enableCashRegister) return;
    const shift = await db.getFirstAsync<{ id: string }>("SELECT id FROM cash_shifts WHERE status = 'OPEN' LIMIT 1");
    if (!shift)
      stop('The cash drawer is not open. Open it first.', [
        { label: 'Open Cash Drawer', type: 'tab', tab: 'Register' },
      ]);
  };
  const dueOf = async (type: 'CUSTOMER' | 'SUPPLIER', id: string) =>
    (await getContactBalances(db, type)).find((b) => b.id === id)?.calculatedBalance || 0;
  const dueText = (value: number) => (value < 0 ? `${rupees(-value)} advance` : rupees(value));

  /** Money paid out of the shop that is not a supplier payment */
  const payOut = async (
    category: 'EXPENSE' | 'SALARY',
    amount: number,
    mode: Mode,
    notes: string,
    staffId: string | null,
  ) => {
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO ledger_entries (
          id, staff_id, account_category, entry_type, amount, notes, is_deleted, created_at, payment_mode
        ) VALUES (?, ?, ?, 'DEBIT', ?, ?, 0, ?, ?)`,
        [generateUUID(), staffId, category, amount, notes, Date.now(), mode],
      );
      if (mode === 'CASH') {
        await db.runAsync("UPDATE cash_shifts SET expected_cash = MAX(0, expected_cash - ?) WHERE status = 'OPEN'", [
          amount,
        ]);
      }
    });
  };

  // ---------- Things only the owner should do by hand ----------
  if (is(/^(?:delete|clear|erase|remove|reset) (?:all|everything|every)\b/i) || is(/^restore\b/i)) {
    return stop(
      'I only change one record at a time. To clear or restore everything, tap your profile picture and open Backup.',
      [{ label: 'Open Backup', type: 'account', page: 'backup' }],
    );
  }
  if (is(/^(?:delete|cancel|remove|undo) (?:the )?(?:last )?(?:bill|invoice|sale)\b/i)) {
    return stop('Bills cannot be deleted, because GST bill numbers must stay in order.');
  }

  // ---------- Delete ----------
  if (is(/^(?:delete|undo|remove) (?:the )?last expense$/i)) {
    return deleteLastEntry("account_category = 'EXPENSE'", [], 'expense');
  }
  if (is(/^(?:delete|undo|remove) (?:the )?last (?:khata )?(?:entry|credit|payment) (?:of|for|from|to) (.+)$/i)) {
    const query = g(1);
    const contact = choose<{ id: string; name: string }>(
      [...matching(customers, query), ...matching(suppliers, query)],
      query,
      'customer or supplier',
    );
    return deleteLastEntry('contact_id = ?', [contact.id], `Khata entry of ${contact.name}`);
  }
  if (is(/^delete (?:(product|item|customer|supplier|staff) )?(.+)$/i)) {
    const query = g(2);
    const wanted = g(1).toLowerCase().replace('item', 'product');
    const options = [
      ...matching(products, query, (p) => p.sku).map((r) => ({ kind: 'product', id: r.id, name: r.name })),
      ...matching(customers, query).map((r) => ({ kind: 'customer', id: r.id, name: r.name })),
      ...matching(suppliers, query).map((r) => ({ kind: 'supplier', id: r.id, name: r.name })),
      ...matching(await allStaff(), query).map((r) => ({ kind: 'staff', id: r.id, name: r.name })),
    ].filter((o) => !wanted || o.kind === wanted);
    if (new Set(options.map((o) => o.kind)).size > 1) {
      return stop(
        'Which one do you want to delete?',
        options
          .slice(0, 6)
          .map((o) => ({ label: `${o.name} (${o.kind})`, type: 'ask', question: `delete ${o.kind} ${o.name}` })),
      );
    }
    const target = choose(options, query, wanted || 'record');
    const lines = ['Old bills and Khata entries are kept.'];
    if (target.kind === 'product') {
      const item = products.find((p) => p.id === target.id)!;
      if (item.stockQuantity > 0) lines.push(`${item.stockQuantity} ${item.unit || 'pcs'} are still in stock.`);
      const usedIn = products.filter((p) => p.bom?.some((b) => b.componentProductId === item.id));
      if (usedIn.length) lines.push(`Used in the recipe of ${usedIn.map((p) => p.name).join(', ')}.`);
    } else if (target.kind !== 'staff') {
      const due = await dueOf(target.kind === 'customer' ? 'CUSTOMER' : 'SUPPLIER', target.id);
      if (due) lines.push(`Balance is ${dueText(due)}. It will no longer show in Khata.`);
    }
    return {
      title: `Delete ${target.kind} ${target.name}?`,
      lines,
      confirmLabel: 'Delete',
      isDelete: true,
      run: async () => {
        if (target.kind === 'product') await store.deleteProduct(target.id);
        if (target.kind === 'customer') await store.deleteCustomer(target.id);
        if (target.kind === 'supplier') await store.deleteSupplier(target.id);
        if (target.kind === 'staff') await db.runAsync('UPDATE staff SET is_active = 0 WHERE id = ?', [target.id]);
        return `${target.name} was deleted.`;
      },
    };
  }

  async function deleteLastEntry(where: string, params: string[], label: string): Promise<PendingChange> {
    const entry = await db.getFirstAsync<{
      id: string;
      amount: number;
      notes: string | null;
      created_at: number;
      transaction_id: string | null;
      payment_mode: string | null;
      account_category: string;
    }>(
      `SELECT * FROM ledger_entries WHERE ${where} AND is_deleted = 0 ORDER BY created_at DESC, rowid DESC LIMIT 1`,
      params,
    );
    if (!entry) return stop(`There is no ${label} to delete.`);
    if (entry.transaction_id) return stop('The last entry came from a bill, so it cannot be deleted on its own.');
    return {
      title: `Delete the last ${label}?`,
      lines: [
        `Amount: ${rupees(entry.amount)}`,
        `Note: ${entry.notes || 'none'}`,
        `Date: ${new Date(entry.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`,
      ],
      confirmLabel: 'Delete',
      isDelete: true,
      run: async () => {
        await db.withTransactionAsync(async () => {
          await db.runAsync('UPDATE ledger_entries SET is_deleted = 1 WHERE id = ?', [entry.id]);
          if (entry.payment_mode === 'CASH') {
            const back = entry.account_category === 'RECEIVABLE' ? -entry.amount : entry.amount;
            await db.runAsync(
              "UPDATE cash_shifts SET expected_cash = MAX(0, expected_cash + ?) WHERE status = 'OPEN' AND opened_at <= ?",
              [back, entry.created_at],
            );
          }
        });
        return `The ${label} of ${rupees(entry.amount)} was deleted.`;
      },
    };
  }

  // ---------- Bills ----------
  if (is(/^mark (?:bill|invoice) #?(.+?) (?:as )?paid$/i)) {
    const wanted = g(1).toLowerCase();
    const found = invoices.filter((inv) => {
      const number = inv.invoiceNumber.toLowerCase();
      return (
        number === wanted ||
        (/^\d+$/.test(wanted) && parseInt(number.split(/[/-]/).pop() || '', 10) === parseInt(wanted, 10))
      );
    });
    if (!found.length) return stop(`I could not find bill ${g(1)}.`);
    const pending = found.filter((inv) => inv.status === 'Pending');
    if (!pending.length) {
      return stop(
        found[0].khataAmount
          ? 'That bill was given on udhar. Record the money in Khata instead, for example "received 200 from Ravi cash".'
          : `Bill ${found[0].invoiceNumber} is not waiting for payment.`,
      );
    }
    if (pending.length > 1) return stop('More than one bill matches. Please type the full bill number.');
    const bill = pending[0];
    return {
      title: `Mark bill ${bill.invoiceNumber} as paid?`,
      lines: [
        `Customer: ${bill.customerName}`,
        `Amount: ${money(bill.totalAmount)}`,
        'Confirm only after the money has arrived.',
      ],
      confirmLabel: 'Mark as Paid',
      run: async () => {
        await store.updateInvoiceStatus(bill.id, 'Paid');
        return `Bill ${bill.invoiceNumber} is marked as paid.`;
      },
    };
  }

  if (is(/^(?:sell|(?:make|create) (?:a )?(?:bill|invoice) (?:for|of)) (\d.*)$/i)) {
    const body = g(1).match(/^(.*?) (?:(?:by|in|on|via) )?(cash|upi|udhar|khata|credit)$/i);
    if (!body) return askMode(['cash', 'upi', 'udhar']);
    const mode = /cash|upi/i.test(body[2]) ? (body[2].toUpperCase() as 'CASH' | 'UPI') : 'KHATA';
    const toAt = body[1].toLowerCase().lastIndexOf(' to ');
    const buyer = toAt > 0 ? customer(body[1].slice(toAt + 4).trim()) : undefined;
    if (mode === 'KHATA' && !buyer) return stop('Udhar needs a customer. For example: sell 2 3D TOP to Ravi udhar');
    if (businessConfig.requireCustomerForCheckout && !buyer)
      return stop('Wholesale bills need a customer. For example: sell 2 3D TOP to Ravi cash');
    await needOpenDrawer(mode);

    // The same prices as at the counter
    const channel = businessConfig.defaultChannel;
    const cart = (toAt > 0 ? body[1].slice(0, toAt) : body[1]).split(/(?:,| and) (?=\d)/i).map((part) => {
      const bits = part.trim().match(/^(\d+) (?:(?:pcs|pieces|units?|x) )?(?:of )?(.+)$/i);
      if (!bits) return stop('Please write each item as a quantity and a name. For example: sell 2 3D TOP cash');
      const item = product(bits[2].trim());
      const quantity = wholeNumber(bits[1]);
      if (!quantity) return stop('The quantity must be at least 1.');
      const madeToOrder = isMadeToOrder(item, businessConfig);
      if (!madeToOrder && quantity > item.stockQuantity) {
        return stop(`Only ${item.stockQuantity} ${item.unit || 'pcs'} of ${item.name} are in stock.`);
      }
      return { item, quantity, ...resolveItemPrice({ product: item, quantity, channel, customerTier: buyer?.tier }) };
    });
    if (new Set(cart.map((c) => c.item.id)).size < cart.length)
      return stop('The same item is listed twice. Please write it once with the full quantity.');
    const bill = cart.map((c) => ({ productId: c.item.id, quantity: c.quantity }));
    for (const { item } of cart) {
      const problem = isMadeToOrder(item, businessConfig) && stockProblem(item, bill, products, businessConfig);
      if (problem) return stop(problem.message);
    }
    const free = cart.find((c) => !(c.unitPrice > 0));
    if (free)
      return stop(
        `${free.item.name} has no selling price yet. Set it first, for example: set ${free.item.name} price to 100`,
      );

    const buyerState = buyer?.stateCode || businessProfile.stateCode || '27';
    const isInterState = !!businessProfile.stateCode && businessProfile.stateCode.trim() !== buyerState.trim();
    const items = cart.map(({ item, quantity, unitPrice }) => ({
      itemId: item.id,
      name: item.name,
      hsn: item.hsnCode || '0000',
      costPrice: Math.round(unitCost(item, products) * 100),
      sellingPrice: Math.round(unitPrice * 100),
      ...getBillRates(item, businessProfile),
      qty: quantity,
    }));
    const totals = calculateCartTotals(items, 0, isInterState);
    const lines = [
      ...cart.map((c) => `${c.quantity} x ${c.item.name} at ${money(c.unitPrice)}`),
      ...(cart.some((c) => c.isWholesaleApplied) ? ['Wholesale prices are used.'] : []),
      ...(chargesGst(businessProfile) ? [`GST: ${rupees(totals.tax)}`] : []),
      `Total: ${rupees(totals.netPayable)}`,
      `Customer: ${buyer?.name || 'Walk-in'}`,
      `Payment: ${mode === 'KHATA' ? 'Udhar' : mode === 'UPI' ? 'UPI' : 'Cash'}`,
    ];
    if (mode === 'UPI') lines.push('Confirm only after the money has arrived.');
    if (mode === 'KHATA' && buyer) lines.push(...(await creditLines(buyer, totals.netPayable)));
    return {
      title: 'Make this bill?',
      lines,
      confirmLabel: 'Make Bill',
      run: async () => {
        const customerName = buyer?.name || 'Walk-in Customer';
        const result = await executeBulletproofCheckout(
          db,
          {
            customerId: buyer?.id,
            customerName,
            isInterState,
            mode,
            cashPaid: mode === 'CASH' ? totals.netPayable : 0,
            upiPaid: mode === 'UPI' ? totals.netPayable : 0,
            khataAdded: mode === 'KHATA' ? totals.netPayable : 0,
            items,
            rawMaterials: businessConfig.deductRawMaterialsOnSale
              ? cart.flatMap((c) =>
                  resolveAtomicBOM(products, c.item.id, c.quantity).map((need) => ({
                    itemId: need.componentProductId,
                    qty: need.requiredQty,
                  })),
                )
              : [],
            meta: {
              customerName,
              customerPhone: buyer?.phone,
              customerEmail: buyer?.email,
              customerAddress: buyer?.address,
              discount: 0,
              discountBeforeTax: true,
              channel,
              invoiceType: 'tax-invoice',
              b2bDetails: { buyerGstin: buyer?.gstin || '', stateCode: buyerState, companyName: buyer?.name || '' },
              taxSplit: {
                taxableAmount: totals.taxable / 100,
                rate: businessProfile.defaultGstRate || 18,
                isInterState,
                cgstRate: isInterState ? 0 : 9,
                cgstAmount: totals.cgst / 100,
                sgstRate: isInterState ? 0 : 9,
                sgstAmount: totals.sgst / 100,
                igstRate: isInterState ? 18 : 0,
                igstAmount: totals.igst / 100,
                totalTax: totals.tax / 100,
                totalWithTax: totals.netPayable / 100,
              },
            },
          },
          featureFlags,
        );
        return `Bill ${result.invoiceNumber} for ${rupees(result.netPayable)} is saved. You can share it from Past Bills.`;
      },
    };
  }

  async function creditLines(who: Customer, amount: number): Promise<string[]> {
    const before = await dueOf('CUSTOMER', who.id);
    const limit = Math.round((who.creditLimit ?? 20000) * 100);
    return [
      `${who.name} will owe: ${dueText(before + amount)} (now ${dueText(before)})`,
      ...(before + amount > limit ? [`This is over the credit limit of ${rupees(limit)}.`] : []),
    ];
  }

  // ---------- Khata ----------
  const isCredit =
    is(
      /^give (?:(?:credit|udhar) (?:of )?)?(\d+(?:\.\d+)?) (?:(?:credit|udhar) )?to (.+?)(?: (?:on |as |in )?(?:credit|udhar))?$/i,
    ) || is(/^add (\d+(?:\.\d+)?) (?:credit|udhar) (?:to|for) (.+)$/i);
  const creditOther =
    !isCredit &&
    (is(/^give (.+?) (\d+(?:\.\d+)?) (?:(?:on|as|in) )?(?:credit|udhar)$/i) ||
      is(/^give (?:credit|udhar) to (.+?) (\d+(?:\.\d+)?)$/i) ||
      is(/^(.+?) ko (\d+(?:\.\d+)?) (?:ka )?udhar(?: (?:diya|do|dena))?$/i));
  if (isCredit || creditOther) {
    const who = customer(isCredit ? g(2) : g(1));
    const amount = paise(isCredit ? g(1) : g(2));
    return {
      title: `Give ${rupees(amount)} credit to ${who.name}?`,
      lines: await creditLines(who, amount),
      confirmLabel: 'Give Credit',
      run: async () => {
        await recordKhataCredit(db, { contactId: who.id, amountPaise: amount });
        return `${rupees(amount)} was added to what ${who.name} owes you.`;
      },
    };
  }
  // "received from Ravi 200 cash" has the amount after the name
  const nameFirst = is(/^(?:got|received?) from (.+?) (\d+(?:\.\d+)?)( .+)?$/i);
  if (nameFirst || is(/^(?:got|received?) (\d+(?:\.\d+)?) from (.+)$/i)) {
    const amount = paise(g(nameFirst ? 2 : 1));
    const { rest, mode } = withMode(nameFirst ? `${g(1)} ${g(3)}`.trim() : g(2));
    const who = customer(rest);
    const due = await dueOf('CUSTOMER', who.id);
    return {
      title: `Record ${rupees(amount)} received from ${who.name}?`,
      lines: [`Paid by: ${mode}`, `Balance after this: ${dueText(due - amount)} (now ${dueText(due)})`],
      confirmLabel: 'Record Payment',
      run: async () => {
        await recordKhataPayment(db, {
          contactId: who.id,
          contactType: 'CUSTOMER',
          amountPaise: amount,
          paymentMode: mode,
        });
        return `${rupees(amount)} from ${who.name} is recorded.`;
      },
    };
  }

  // ---------- Staff ----------
  if (is(/^mark (.+?) (?:as )?(present|absent|half ?day)(?: (today|yesterday))?$/i)) {
    const who = await staffMember(g(1));
    const date = new Date();
    if (/yesterday/i.test(g(3))) date.setDate(date.getDate() - 1);
    const day = localDateString(date);
    const status = /present/i.test(g(2)) ? 'PRESENT' : /absent/i.test(g(2)) ? 'ABSENT' : 'HALF_DAY';
    const label = { PRESENT: 'present', ABSENT: 'absent', HALF_DAY: 'half day' }[status];
    const old = await db.getFirstAsync<{ status: string }>(
      'SELECT status FROM staff_attendance WHERE staff_id = ? AND date = ?',
      [who.id, day],
    );
    return {
      title: `Mark ${who.name} ${label}?`,
      lines: [`Date: ${day}`, ...(old ? [`This replaces: ${old.status.replace('_', ' ').toLowerCase()}`] : [])],
      confirmLabel: 'Save Attendance',
      run: async () => {
        await db.runAsync(
          `INSERT INTO staff_attendance (id, staff_id, date, status) VALUES (?, ?, ?, ?)
           ON CONFLICT(staff_id, date) DO UPDATE SET status = excluded.status`,
          [generateUUID(), who.id, day, status],
        );
        return `${who.name} is marked ${label} for ${day}.`;
      },
    };
  }
  if (is(/^(?:give|pay|paid) salary (?:of )?(\d+(?:\.\d+)?) to (.+)$/i)) {
    const amount = paise(g(1));
    const { rest, mode } = withMode(g(2));
    const isLastMonth = / for last month$/i.test(rest);
    const date = salaryDate(isLastMonth);
    const who = await staffMember(rest.replace(/ for (?:last|this) month$/i, ''));
    await needOpenDrawer(mode);
    const left = (await loadStaffForDate(date)).find((s) => s.id === who.id)?.netPayablePaise || 0;
    const month = salaryMonthName(date);
    return {
      title: `Pay ${rupees(amount)} salary to ${who.name}?`,
      lines: [
        `For: ${month}`,
        `Paid by: ${mode}`,
        ...(amount > left ? [`This is more than what is left to pay: ${rupees(Math.max(0, left))}.`] : []),
      ],
      confirmLabel: 'Pay Salary',
      run: async () => {
        await recordSalaryPayment({
          staffId: who.id,
          amountPaise: amount,
          notes: `Salary paid to ${who.name} - ${month} [${mode === 'CASH' ? 'Cash' : mode}]`,
          mode,
          month: date.slice(0, 7),
          shiftId: mode === 'CASH' && featureFlags.enableCashRegister ? await getOpenShiftId() : null,
        });
        return `${rupees(amount)} salary to ${who.name} is recorded.`;
      },
    };
  }
  if (is(/^(?:give |pay |add )?(?:salary )?advance (?:of )?(\d+(?:\.\d+)?) to (.+)$/i)) {
    const amount = paise(g(1));
    const { rest, mode } = withMode(g(2));
    const who = await staffMember(rest);
    await needOpenDrawer(mode);
    return {
      title: `Pay ${rupees(amount)} advance to ${who.name}?`,
      lines: [`Paid by: ${mode}`, "It will be cut from this month's salary."],
      confirmLabel: 'Pay Advance',
      run: async () => {
        await payOut('SALARY', amount, mode, `Salary Advance to ${who.name} [${mode}]`, who.id);
        return `${rupees(amount)} advance to ${who.name} is recorded.`;
      },
    };
  }
  if (
    is(
      /^(?:add|new|create) staff (.+?) (?:salary |wage )?(\d+(?:\.\d+)?) ?(?:per |a |\/ ?)?(day|daily|month|monthly)$/i,
    )
  ) {
    const name = g(1);
    const amount = paise(g(2));
    const daily = /^da/i.test(g(3));
    const exists = matching(await allStaff(), name).some((s) => s.name.toLowerCase() === name.toLowerCase());
    return {
      title: `Add staff member ${name}?`,
      lines: [
        `Pay: ${rupees(amount)} per ${daily ? 'day' : 'month'}`,
        ...(exists ? ['Someone with this name is already on your staff.'] : []),
      ],
      confirmLabel: 'Add Staff',
      run: async () => {
        await db.runAsync(
          'INSERT INTO staff (id, name, phone, role, salary_type, base_salary, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)',
          [generateUUID(), name, '+91 00000 00000', 'Staff', daily ? 'DAILY' : 'MONTHLY', amount, Date.now()],
        );
        return `${name} was added to your staff.`;
      },
    };
  }
  if (is(/^(?:add|new|create) staff\b/i))
    return stop('Please include the pay. For example: add staff Asha 500 per day');

  // ---------- Expenses and suppliers ----------
  const isExpense =
    is(/^(?:add|log|new|record) (?:an? )?expense (?:of )?(\d+(?:\.\d+)?) (?:for |on )?(.+)$/i) ||
    is(/^(?:add|log|record) (\d+(?:\.\d+)?) (?:as )?expense (?:for |on )?(.+)$/i) ||
    is(/^spent (\d+(?:\.\d+)?) (?:on |for )(.+)$/i);
  if (isExpense) {
    const amount = paise(g(1));
    const { rest, mode } = withMode(g(2));
    if (!rest) return stop('What was it for? For example: add expense 150 tea cash');
    await needOpenDrawer(mode);
    return {
      title: `Add expense of ${rupees(amount)}?`,
      lines: [`For: ${rest}`, `Paid by: ${mode}`],
      confirmLabel: 'Add Expense',
      run: async () => {
        await payOut('EXPENSE', amount, mode, `${rest} [${mode}]`, null);
        return `Expense of ${rupees(amount)} for ${rest} is saved.`;
      },
    };
  }
  const payFirst = is(/^(?:pay|paid) (\d+(?:\.\d+)?) to (?:supplier )?(.+)$/i);
  if (payFirst || is(/^(?:pay|paid) (?:supplier )?(.+?) (\d+(?:\.\d+)?)( .+)?$/i)) {
    const amount = paise(payFirst ? g(1) : g(2));
    const { rest, mode } = withMode(payFirst ? g(2) : `${g(1)} ${g(3)}`.trim());
    const who = supplier(rest);
    const due = await dueOf('SUPPLIER', who.id);
    return {
      title: `Record ${rupees(amount)} paid to ${who.name}?`,
      lines: [`Paid by: ${mode}`, `You will owe: ${dueText(due - amount)} (now ${dueText(due)})`],
      confirmLabel: 'Record Payment',
      run: async () => {
        await recordKhataPayment(db, {
          contactId: who.id,
          contactType: 'SUPPLIER',
          amountPaise: amount,
          paymentMode: mode,
        });
        return `${rupees(amount)} paid to ${who.name} is recorded.`;
      },
    };
  }

  // ---------- Customers, suppliers and products ----------
  if (is(/^(?:add|new|create) (customer|supplier)\b ?(.*)$/i)) {
    const kind = g(1).toLowerCase();
    const parts = g(2).match(/^(.*?)(?: (?:phone |mobile )?(\+?\d[\d -]{8,14}\d))?$/i);
    const name = parts?.[1].trim() || '';
    const phone = parts?.[2]?.trim() || '';
    if (!name || /^\+?\d+$/.test(name)) return stop(`Please include a name. For example: add ${kind} Ravi 9876543210`);
    const rows: { name: string }[] = kind === 'customer' ? customers : suppliers;
    const exists = rows.some((r) => r.name.toLowerCase() === name.toLowerCase());
    return {
      title: `Add ${kind} ${name}?`,
      lines: [
        `Phone: ${phone || 'not given'}`,
        ...(kind === 'customer' ? ['Credit limit: ₹20,000.00'] : []),
        ...(exists ? [`A ${kind} with this name already exists.`] : []),
      ],
      confirmLabel: `Add ${kind === 'customer' ? 'Customer' : 'Supplier'}`,
      run: async () => {
        const common = { name, phone, email: '', address: '', status: 'Active' as const };
        if (kind === 'customer') await store.addCustomer({ ...common, creditLimit: 20000 });
        else await store.addSupplier({ ...common, company: name, category: 'General' });
        return `${name} was added.`;
      },
    };
  }

  if (is(/^(?:add|new|create) (?:a )?(?:new )?(?:product|item)\b ?(.*)$/i)) {
    const values: Record<string, string> = {};
    const name = g(1)
      .replace(
        /\b(price|cost|wholesale|stock|reorder|hsn|gst) (\d+(?:\.\d+)?)(?=\s|$)/gi,
        (_all, key: string, value: string) => {
          values[key.toLowerCase()] = value;
          return '\n';
        },
      )
      .trim();
    if (!name || name.includes('\n') || !values.price) {
      return stop(
        'Please write the name first, then the price. For example: add product Bell price 80 cost 50 stock 20',
      );
    }
    if (products.some((p) => p.name.toLowerCase() === name.toLowerCase()))
      return stop(`${name} is already in your products.`);
    const gst = Number(values.gst ?? businessProfile.defaultGstRate ?? 18);
    if (!ALL_INDIAN_GST_SLABS.some((slab) => slab.rate === gst))
      return stop('GST must be 0, 0.25, 3, 5, 12, 18, 28 or 40.');
    const price = positive(values.price);
    const cost = Number(values.cost || 0);
    const stock = wholeNumber(values.stock || '0');
    const reorder = wholeNumber(values.reorder || '5');
    return {
      title: `Add product ${name}?`,
      lines: [
        `Selling price: ${money(price)}`,
        cost ? `Cost: ${money(cost)}` : 'Cost: not given, so profit will look too high',
        ...(cost > price ? ['The cost is higher than the selling price.'] : []),
        ...(values.wholesale ? [`Wholesale price: ${money(Number(values.wholesale))}`] : []),
        `Stock: ${stock}, reorder at ${reorder}`,
        `GST: ${gst}%, HSN: ${values.hsn || 'not given'}`,
      ],
      confirmLabel: 'Add Product',
      run: async () => {
        await store.addProduct({
          name,
          sku: `SKU-${generateUUID().slice(0, 8).toUpperCase()}`,
          category: 'General',
          costPrice: cost,
          sellingPrice: price,
          wholesalePrice: values.wholesale ? Number(values.wholesale) : undefined,
          stockQuantity: stock,
          reorderLevel: reorder,
          supplierId: '',
          supplierName: '',
          hsnCode: values.hsn || '0000',
          cgstRate: gst * 50,
          sgstRate: gst * 50,
          igstRate: gst * 100,
        });
        return `${name} was added to your products.`;
      },
    };
  }

  if (is(/^rename (?:(product|customer|supplier) )?(.+?) to (.+)$/i)) {
    const kind = g(1).toLowerCase() || 'product';
    const newName = g(3);
    const target = kind === 'product' ? product(g(2)) : kind === 'customer' ? customer(g(2)) : supplier(g(2));
    return {
      title: `Rename ${kind} ${target.name}?`,
      lines: [`New name: ${newName}`],
      confirmLabel: 'Rename',
      run: async () => {
        if (kind === 'product') await store.updateProduct(target.id, { name: newName });
        else if (kind === 'customer') await store.updateCustomer(target.id, { name: newName });
        else await store.updateSupplier(target.id, { name: newName });
        return `${target.name} is now ${newName}.`;
      },
    };
  }

  const FIELD =
    '((?:selling |retail |cost |wholesale )?price|cost|stock|reorder level|hsn(?: code)?|credit limit|phone(?: number)?)';
  const fieldFirst = is(
    new RegExp(`^(?:set|change|update) (?:the )?${FIELD} (?:of|for) (.+?) (?:to|as|=) (\\+?[\\d.]+)$`, 'i'),
  );
  if (fieldFirst || is(new RegExp(`^(?:set|change|update) (.+?)(?:'s)? ${FIELD} (?:to|as|=) (\\+?[\\d.]+)$`, 'i'))) {
    const field = g(fieldFirst ? 1 : 2).toLowerCase();
    const query = g(fieldFirst ? 2 : 1);
    const value = g(3);

    if (field === 'credit limit' || field.startsWith('phone')) {
      const isLimit = field === 'credit limit';
      if (!isLimit && !/^\+?\d{10,14}$/.test(value)) return stop('Please use a phone number of at least 10 digits.');
      const who = isLimit
        ? customer(query)
        : choose<Customer | Supplier>(
            [...matching(customers, query), ...matching(suppliers, query)],
            query,
            'customer or supplier',
          );
      const isCustomer = customers.some((c) => c.id === who.id);
      const limit = isLimit ? positive(value) : 0;
      return {
        title: `Change the ${isLimit ? 'credit limit' : 'phone number'} of ${who.name}?`,
        lines: [
          `Now: ${isLimit ? money((who as Customer).creditLimit || 0) : who.phone || 'not set'}`,
          `New: ${isLimit ? money(limit) : value}`,
        ],
        confirmLabel: 'Save Change',
        run: async () => {
          if (isLimit) await store.updateCustomer(who.id, { creditLimit: limit });
          else if (isCustomer) await store.updateCustomer(who.id, { phone: value });
          else await store.updateSupplier(who.id, { phone: value });
          return `${who.name} was updated.`;
        },
      };
    }

    const item = product(query);
    const lines: string[] = [];
    let change: Partial<Product>;
    if (field === 'stock') {
      change = { stockQuantity: wholeNumber(value) };
      lines.push(
        `Now: ${item.stockQuantity} ${item.unit || 'pcs'}`,
        `New: ${change.stockQuantity} ${item.unit || 'pcs'}`,
      );
    } else if (field === 'reorder level') {
      change = { reorderLevel: wholeNumber(value) };
      lines.push(`Now: ${item.reorderLevel}`, `New: ${change.reorderLevel}`);
    } else if (field.startsWith('hsn')) {
      if (!/^\d{4,8}$/.test(value)) return stop('An HSN code has 4 to 8 digits.');
      change = { hsnCode: value };
      lines.push(`Now: ${item.hsnCode || 'not set'}`, `New: ${value}`);
    } else {
      const amount = positive(value);
      const key = field.startsWith('cost')
        ? 'costPrice'
        : field.startsWith('wholesale')
          ? 'wholesalePrice'
          : 'sellingPrice';
      change = { [key]: amount };
      lines.push(`Now: ${item[key] === undefined ? 'not set' : money(item[key] || 0)}`, `New: ${money(amount)}`);
      const next = { ...item, ...change };
      if (next.costPrice > (key === 'wholesalePrice' ? amount : next.sellingPrice))
        lines.push('This is below cost, so you would sell at a loss.');
    }
    const label = field === 'price' ? 'selling price' : field.replace('hsn', 'HSN');
    return {
      title: `Change the ${label} of ${item.name}?`,
      lines,
      confirmLabel: 'Save Change',
      run: async () => {
        await store.updateProduct(item.id, change);
        return `The ${label} of ${item.name} was updated.`;
      },
    };
  }

  // Last, because "add 10 ..." is the loosest pattern
  if (
    is(
      /^(add|remove|reduce) (\d+(?:\.\d+)?) (?:(?:pcs|pieces|units?) )?(?:stock )?(?:of |to |from |in )?(.+?)(?: (?:to|in|from) stock)?$/i,
    )
  ) {
    const adding = g(1).toLowerCase() === 'add';
    const quantity = wholeNumber(g(2));
    const item = product(g(3));
    if (!quantity) return stop('The quantity must be at least 1.');
    if (!adding && quantity > item.stockQuantity)
      return stop(`${item.name} has only ${item.stockQuantity} ${item.unit || 'pcs'} in stock.`);
    const delta = adding ? quantity : -quantity;
    return {
      title: `${adding ? 'Add' : 'Remove'} ${quantity} ${item.name}?`,
      lines: [`Stock now: ${item.stockQuantity}`, `Stock after: ${item.stockQuantity + delta}`],
      confirmLabel: adding ? 'Add Stock' : 'Remove Stock',
      run: async () => {
        await store.adjustStock(item.id, delta);
        return `${item.name} now has ${item.stockQuantity + delta} in stock.`;
      },
    };
  }

  return null;
}
