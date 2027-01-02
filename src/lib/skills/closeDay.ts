import { getDrawerCash } from '../drawer';
import { rupees } from '../shareSummary';
import { loadStaffForDate } from '../staffData';
import type { AssistantAction } from '../storeAssistant';
import { localDateString } from '../utils';
import { checkBackupHealth } from '../watchdog';
import { bullets, dayStart } from './shared';
import type { Skill } from './types';

export const closeDay: Skill = {
  label: 'Close My Day',
  detail: "Today's sales, cash, udhar and what is still to do",
  question: 'Close my day',
  areas: ['cash'],
  says: [
    /^(?:close|end) (?:my |the )?(?:day|shop|store)$/,
    /^(?:day close|day end|end of (?:the )?day)$/,
    /^(?:din|dukaa?n|shop|aaj ka hisaa?b) (?:band|close) (?:karo|kar do|karna hai)$/,
  ],
  run: async ({ db, store }) => {
    const { featureFlags: flags, invoices, businessProfile } = store;
    const today = dayStart();
    const sales = await db.getFirstAsync<{ bills: number; total: number; cash: number; upi: number; khata: number }>(
      `SELECT COALESCE(SUM(transaction_type = 'SALE'), 0) AS bills, COALESCE(SUM(net_payable), 0) AS total,
              COALESCE(SUM(cash_paid), 0) AS cash, COALESCE(SUM(upi_paid), 0) AS upi, COALESCE(SUM(khata_added), 0) AS khata
       FROM transactions
       WHERE transaction_type IN ('SALE', 'RETURN') AND status IN ('COMPLETED', 'Paid') AND is_deleted = 0 AND created_at >= ?`,
      [today],
    );
    // Money with a bill is already in the sales above
    const other = await db.getFirstAsync<{ spent: number; wages: number; udhar: number; received: number }>(
      `SELECT COALESCE(SUM(CASE WHEN account_category = 'EXPENSE' THEN amount END), 0) AS spent,
              COALESCE(SUM(CASE WHEN account_category = 'SALARY' THEN amount END), 0) AS wages,
              COALESCE(SUM(CASE WHEN account_category = 'RECEIVABLE' AND entry_type = 'DEBIT' AND transaction_id IS NULL AND COALESCE(notes, '') <> 'Opening Khata Balance' THEN amount END), 0) AS udhar,
              COALESCE(SUM(CASE WHEN account_category = 'RECEIVABLE' AND entry_type = 'CREDIT' AND transaction_id IS NULL THEN amount END), 0) AS received
       FROM ledger_entries WHERE is_deleted = 0 AND created_at >= ?`,
      [today],
    );
    const rows = [
      `Sales with GST: ${rupees(sales?.total || 0)} (${sales?.bills || 0} bills)`,
      `Cash: ${rupees(sales?.cash || 0)}`,
      `UPI: ${rupees(sales?.upi || 0)}`,
    ];
    if (flags.enableKhataCRM) {
      rows.push(`New udhar: ${rupees((sales?.khata || 0) + (other?.udhar || 0))}`);
      rows.push(`Old udhar received: ${rupees(other?.received || 0)}`);
    }
    rows.push(`Expenses: ${rupees(other?.spent || 0)}`);
    if (flags.enableStaffPayroll) rows.push(`Paid to staff: ${rupees(other?.wages || 0)}`);

    const todo: string[] = [];
    const actions: AssistantAction[] = [];
    if (flags.enableCashRegister) {
      const drawer = await getDrawerCash(db);
      if (drawer) {
        rows.push(`Cash the drawer should have: ${rupees(drawer.expected)}`);
        todo.push('Count the cash and close the drawer');
        actions.push({ label: 'Close Cash Drawer', type: 'tab', tab: 'Register' });
      }
    }
    const waiting = invoices.filter((bill) => bill.status === 'Pending').length;
    if (waiting) {
      todo.push(`UPI bills not marked paid: ${waiting}`);
      actions.push({ label: 'See Bills', type: 'tab', tab: 'POS' });
    }
    if (flags.enableStaffPayroll) {
      const unmarked = (await loadStaffForDate(localDateString())).filter((m) => m.selectedDateStatus === 'UNMARKED');
      if (unmarked.length) {
        todo.push(`Staff not marked today: ${unmarked.map((m) => m.name).join(', ')}`);
        actions.push({ label: 'Mark Attendance', type: 'tab', tab: 'Payroll' });
      }
    }
    if (!(await checkBackupHealth(db)).isHealthy) {
      todo.push('Make a backup');
      actions.push({ label: 'Open Backup', type: 'account', page: 'backup' });
    }
    const date = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    actions.push({
      label: 'Share Summary',
      type: 'share',
      text: `*${businessProfile.tradeName || 'Store'}: ${date}*\n${bullets(rows)}`,
    });
    return {
      text: `Your day so far:\n${bullets(rows)}\n\n${
        todo.length ? `Before you close:\n${bullets(todo)}` : 'Nothing is left to do. Good night!'
      }`,
      source: 'bills, Khata, cash drawer and staff records',
      actions,
    };
  },
};
