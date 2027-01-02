import { rupees } from '../shareSummary';
import { loadStaffForDate } from '../staffData';
import type { AssistantAction } from '../storeAssistant';
import { localDateString } from '../utils';
import { bullets } from './shared';
import type { Skill } from './types';

const MAX = 6;

/** The last day of last month, or today */
export const salaryDate = (isLastMonth: boolean, now = new Date()) =>
  localDateString(isLastMonth ? new Date(now.getFullYear(), now.getMonth(), 0) : now);

export const salaryMonthName = (date: string) =>
  new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

export const paySalaries: Skill = {
  label: 'Salary Day',
  detail: 'Days worked, advances, and what is left to pay each person',
  question: 'Salary day',
  module: 'enableStaffPayroll',
  says: [
    /^(?:salary day|pay (?:the |all |my )?(?:salary|salaries|staff|wages))(?: for)?(?: ((?:this|last|is|pichle) (?:month|mahine)))?$/,
    /^(?:(pichle mahine|is mahine) ki )?(?:sab ki |staff ki )?salary (?:do|de do|dena hai|deni hai|baa?nto|karo)$/,
  ],
  run: async ({ about }) => {
    const isLastMonth = /last|pichle/.test(about);
    const date = salaryDate(isLastMonth);
    const staff = await loadStaffForDate(date);
    if (!staff.length)
      return { text: 'You have no staff saved yet.', actions: [{ label: 'Open Staff', type: 'tab', tab: 'Payroll' }] };
    const rows = staff.map((m) => {
      const left = m.netPayablePaise;
      return `${m.name}: ${m.effectiveDays} days, earned ${rupees(m.accruedWagesPaise)}, paid ${rupees(m.totalAdvancesPaise)}, ${
        left > 0 ? `left ${rupees(left)}` : left < 0 ? `${rupees(-left)} extra paid` : 'nothing left'
      }`;
    });
    const due = staff.filter((m) => m.netPayablePaise > 0);
    const actions: AssistantAction[] = due.slice(0, MAX).map((m) => ({
      label: `Pay ${m.name} ${rupees(m.netPayablePaise)}`,
      type: 'ask',
      question: `pay salary ${m.netPayablePaise / 100} to ${m.name}${isLastMonth ? ' for last month' : ''}`,
    }));
    actions.push(
      isLastMonth
        ? { label: 'This Month', type: 'ask', question: 'Salary day this month' }
        : { label: 'Last Month', type: 'ask', question: 'Salary day last month' },
      { label: 'Open Staff', type: 'tab', tab: 'Payroll' },
    );
    return {
      text:
        `Salary for ${salaryMonthName(date)}:\n${bullets(rows)}\n\n` +
        `Left to pay: ${rupees(due.reduce((sum, m) => sum + m.netPayablePaise, 0))}. This counts only the days marked in attendance.`,
      source: 'staff records',
      actions,
    };
  },
};
