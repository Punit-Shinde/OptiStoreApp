import type { AppFeatureFlags } from './businessConfig';
import { type Area, type Assistant, knows, STORE } from './assistants';
import { SKILLS } from './skills';
import type { Skill } from './skills/types';

export interface AssistantOption {
  label: string;
  /** Put into the message box when picked. Questions are complete, so they are sent at once. */
  insert: string;
  isQuestion?: boolean;
  /** A full message, shown while the owner fills in the rest */
  example?: string;
  /** What a skill does, shown under its name instead of the example */
  detail?: string;
  module?: keyof AppFeatureFlags;
  /** When not the areas of its group */
  areas?: Area[];
}

export interface AssistantOptionGroup {
  title: string;
  module?: keyof AppFeatureFlags;
  /** What it is about. None means every assistant has it. */
  areas?: Area[];
  options: AssistantOption[];
}

const ask = (question: string, areas?: Area[]): AssistantOption => ({
  label: question,
  insert: question,
  isQuestion: true,
  areas,
});
const change = (label: string, insert: string, example: string): AssistantOption => ({ label, insert, example });

const skills = (group?: Skill['group']): AssistantOption[] =>
  SKILLS.filter((skill) => skill.group === group).map(({ label, detail, question, example, module, areas }) => ({
    label,
    detail,
    insert: question,
    example,
    module,
    areas,
    isQuestion: !example,
  }));

const SALES: Area[] = ['bills', 'business'];

/** Everything the assistant can do, shown when the owner types "/" */
export const ASSISTANT_OPTIONS: AssistantOptionGroup[] = [
  { title: 'Skills', options: skills() },
  { title: 'Plan and analyse', options: skills('plan') },
  {
    title: 'Stock and products',
    areas: ['stock'],
    options: [
      ask('Which items are low on stock?'),
      change('Check stock of an item', 'how many left of ', 'how many left of 3D TOP'),
      change('Check a price', 'price of ', 'price of 3D TOP'),
      change('Add stock', 'add 1 ', 'add 10 3D TOP'),
      change('Remove stock', 'remove 1 ', 'remove 2 3D TOP'),
      change('Change a price', 'set price of ', 'set price of 3D TOP to 400'),
      change('Change the low stock level', 'set reorder level of ', 'set reorder level of 3D TOP to 10'),
      change('Add a product', 'add product ', 'add product Bell price 80 cost 50 stock 20'),
      change('Delete a product', 'delete product ', 'delete product Bell'),
    ],
  },
  {
    title: 'Bills and sales',
    areas: ['bills'],
    options: [
      ask('How much did we sell today?', SALES),
      ask('How much did we sell this month?', SALES),
      ask('How much did we collect yesterday?', SALES),
      ask('What sold the most this month?', SALES),
      change('Make a bill', 'sell 1 ', 'sell 2 3D TOP to Ravi upi'),
      change('Find a bill', 'show bill ', 'show bill 12'),
      change('Mark a UPI bill as paid', 'mark bill ', 'mark bill 12 paid'),
    ],
  },
  {
    title: 'Khata',
    areas: ['khata'],
    module: 'enableKhataCRM',
    options: [
      ask('Who has udhar pending?'),
      ask('How much do I owe suppliers?'),
      change('Give credit (udhar)', 'give credit ', 'give credit 500 to Ravi'),
      change('Record a payment received', 'received ', 'received 200 from Ravi cash'),
      change('Pay a supplier', 'pay supplier ', 'pay supplier Apex 1000 upi'),
      change('Add a customer', 'add customer ', 'add customer Ravi 9876543210'),
      change('Add a supplier', 'add supplier ', 'add supplier Apex 9876543210'),
      change('Delete a customer', 'delete customer ', 'delete customer Ravi'),
      change('Delete a supplier', 'delete supplier ', 'delete supplier Apex'),
      change('Delete the last Khata entry', 'delete last entry of ', 'delete last entry of Ravi'),
    ],
  },
  {
    title: 'Money',
    areas: ['cash'],
    options: [
      ask('What is my profit this month?', ['business']),
      ask('How much did I spend this month?', ['cash', 'business']),
      ask('How much GST this month?', ['business']),
      ask('How much cash is in the drawer?'),
      change('Add an expense', 'add expense ', 'add expense 150 tea cash'),
      { label: 'Delete the last expense', insert: 'delete last expense', isQuestion: true },
    ],
  },
  {
    title: 'Staff',
    areas: ['staff'],
    module: 'enableStaffPayroll',
    options: [
      ask('Which staff are present today?'),
      change('Mark attendance', 'mark ', 'mark Asha present'),
      change('Pay salary', 'pay salary ', 'pay salary 5000 to Asha upi'),
      change('Pay an advance', 'advance ', 'advance 500 to Asha cash'),
      change('Add a staff member', 'add staff ', 'add staff Asha 500 per day'),
      change('Delete a staff member', 'delete staff ', 'delete staff Asha'),
    ],
  },
  { title: 'Backup', options: [ask('When was my last backup?')] },
  {
    title: 'Calculator',
    options: [
      {
        label: 'Work out a sum',
        detail: 'Such as 2500 + 18% or 18% of 2500',
        insert: 'calculate ',
        example: 'calculate 2500 + 18%',
      },
    ],
  },
  {
    title: 'Web',
    options: [change('Search the web', 'search the web for ', 'search the web for GST rate on seat covers')],
  },
];

export function findOptions(
  search: string,
  flags: AppFeatureFlags,
  assistant: Assistant = STORE,
): AssistantOptionGroup[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return ASSISTANT_OPTIONS.filter((group) => !group.module || flags[group.module])
    .map((group) => ({
      ...group,
      options: group.options.filter((o) => {
        if ((o.module && !flags[o.module]) || !knows(assistant, o.areas ?? group.areas)) return false;
        const text = `${group.title} ${o.label} ${o.insert} ${o.detail || ''}`.toLowerCase();
        return words.every((w) => text.includes(w));
      }),
    }))
    .filter((group) => group.options.length);
}
