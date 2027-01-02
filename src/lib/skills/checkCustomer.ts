import { getContactBalances, getContactLedgerEntries } from '../khataEngine';
import { rupees } from '../shareSummary';
import type { AssistantAction } from '../storeAssistant';
import { bullets, DAY, hasPhone, pickCustomer, shortDate } from './shared';
import type { Skill } from './types';

/** No payment for this long means: ask for money before giving more */
const LATE_DAYS = 30;

export const checkCustomer: Skill = {
  label: 'Check a Customer',
  detail: 'Balance, limit and last payments before you give more udhar',
  question: 'check customer ',
  example: 'check customer Ravi',
  module: 'enableKhataCRM',
  areas: ['khata'],
  says: [
    /^(?:check customer|customer check)(?: (.+))?$/,
    /^(?:can i|should i|is it safe to) give (?:more )?(?:udhar|credit) to (.+)$/,
    /^(.+?) ko (?:aur )?udhar (?:de|dena) (?:sakte hain|sakta hu|sakta hun|sakti hu|chahiye|theek hai|safe hai|sahi hai)(?: kya)?$/,
  ],
  run: async ({ db, store, about }) => {
    if (!about)
      return {
        text: 'Which customer? Type the name after it.',
        actions: [{ label: 'Pick a Customer', type: 'write', insert: 'check customer @' }],
      };
    const picked = pickCustomer(store, about, { question: (name) => `check customer ${name}` });
    if ('answer' in picked) return picked.answer;
    const { customer } = picked;
    const due = (await getContactBalances(db, 'CUSTOMER')).find((c) => c.id === customer.id)?.calculatedBalance || 0;
    const limit = Math.round((customer.creditLimit ?? 20000) * 100);
    const entries = await getContactLedgerEntries(db, customer.id);
    const payments = entries.filter((e) => e.entry_type === 'CREDIT' && !e.transaction_id);
    const taken = entries.filter((e) => e.entry_type === 'DEBIT');
    // Waiting since the last payment, or since the first udhar when nothing was ever paid
    const since = payments[0]?.created_at ?? taken[taken.length - 1]?.created_at;
    const waiting = since ? Math.floor((Date.now() - since) / DAY) : 0;
    const room = limit - due;

    const advice =
      due > 0 && room <= 0
        ? 'Do not give more udhar now. The limit is used up.'
        : due > 0 && waiting >= LATE_DAYS
          ? `Ask for a payment first. Nothing was paid for ${waiting} days.`
          : entries.length
            ? `More udhar looks fine, up to ${rupees(room)}.`
            : `No udhar before, so start small. The limit is ${rupees(limit)}.`;
    const rows = [
      due < 0 ? `Advance paid: ${rupees(-due)}` : `Owes you: ${rupees(due)}`,
      `Udhar limit: ${rupees(limit)}`,
      ...payments.slice(0, 3).map((e) => `Paid ${rupees(e.amount)} on ${shortDate(e.created_at)}`),
      ...(payments.length ? [] : ['No payment yet']),
    ];
    const actions: AssistantAction[] = [];
    if (due > 0 && hasPhone(customer.phone))
      actions.push({
        label: 'Send Reminder',
        type: 'remind',
        name: customer.name,
        phone: customer.phone,
        amountRupees: due / 100,
      });
    if (room > 0) actions.push({ label: 'Give Udhar', type: 'write', insert: `give credit to ${customer.name} ` });
    if (due > 0) actions.push({ label: 'Got Payment', type: 'write', insert: `received from ${customer.name} ` });
    return { text: `${customer.name}\n${bullets(rows)}\n\n${advice}`, source: 'Khata, customers', actions };
  },
};
