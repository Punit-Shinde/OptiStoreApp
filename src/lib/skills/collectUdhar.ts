import { getContactBalances } from '../khataEngine';
import { rupees } from '../shareSummary';
import type { AssistantAction } from '../storeAssistant';
import { bullets, hasPhone, pickCustomer, shortDate } from './shared';
import type { Skill } from './types';

const MAX = 5;

export const collectUdhar: Skill = {
  label: 'Collect Udhar',
  detail: 'Who owes the most, when they last paid, and a reminder for each',
  question: 'Collect udhar',
  module: 'enableKhataCRM',
  areas: ['khata'],
  says: [
    /^(?:collect|recover) (?:my |the |all )?(?:udhar|dues|khata)(?: (?:from |of )?(.+))?$/,
    /^(?:(.+?) (?:se|ka) )?(?:udhar|paise|paisa) (?:vasoo?l|wasoo?l|collect)(?: (?:karo|karna hai|kar lo))?$/,
  ],
  run: async ({ db, store, about }) => {
    let due = (await getContactBalances(db, 'CUSTOMER')).filter((c) => c.calculatedBalance > 0);
    if (about) {
      const picked = pickCustomer(store, about, { question: (name) => `collect udhar ${name}` });
      if ('answer' in picked) return picked.answer;
      due = due.filter((c) => c.id === picked.customer.id);
      if (!due.length) return { text: `${picked.customer.name} owes nothing.`, source: 'Khata, customers' };
    }
    if (!due.length) return { text: 'No customer has udhar pending.', source: 'Khata, customers' };

    const paid = await db.getAllAsync<{ id: string; at: number }>(
      `SELECT contact_id AS id, MAX(created_at) AS at FROM ledger_entries
       WHERE account_category = 'RECEIVABLE' AND entry_type = 'CREDIT' AND transaction_id IS NULL AND is_deleted = 0
       GROUP BY contact_id`,
    );
    const lastPaid = new Map(paid.map((row) => [row.id, row.at]));
    const rows = due.map((c) => {
      const at = lastPaid.get(c.id);
      return `${c.name}: ${rupees(c.calculatedBalance)}, ${at ? `last paid ${shortDate(at)}` : 'no payment yet'}`;
    });
    const actions: AssistantAction[] = due
      .slice(0, MAX)
      .filter((c) => hasPhone(c.phone))
      .map((c) => ({
        label: `Remind ${c.name}`,
        type: 'remind',
        name: c.name,
        phone: c.phone,
        amountRupees: c.calculatedBalance / 100,
      }));
    const noPhone = due.slice(0, MAX).filter((c) => !hasPhone(c.phone));
    if (about) actions.push({ label: 'Got Payment', type: 'write', insert: `received from ${due[0].name} ` });
    actions.push({ label: 'Open Khata', type: 'tab', tab: 'Khata' });
    const total = rupees(due.reduce((sum, c) => sum + c.calculatedBalance, 0));
    return {
      text:
        (about ? bullets(rows) : `To collect: ${total}. Start with the biggest:\n${bullets(rows, MAX)}`) +
        (noPhone.length ? `\n\nNo phone number saved: ${noPhone.map((c) => c.name).join(', ')}` : ''),
      source: 'Khata, customers',
      actions,
    };
  },
};
