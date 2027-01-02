import type { AppFeatureFlags } from './businessConfig';
import type { PrimaryTab } from './store';

/** A part of the shop's records. Each one belongs to an assistant that knows it. */
export type Area = 'stock' | 'bills' | 'khata' | 'staff' | 'cash' | 'business';

export type AssistantId = 'store' | 'billing' | 'khata' | 'staff' | 'planner';

export interface Assistant {
  id: AssistantId;
  name: string;
  icon: string;
  /** What it looks after, shown where the owner picks one */
  about: string;
  /** The records it may answer from. The Store Assistant has them all. */
  areas: Area[];
  /** It is hidden when all of these are switched off */
  modules?: (keyof AppFeatureFlags)[];
  /** The pages it opens on */
  tabs: PrimaryTab[];
  /** The names "@" lists, in order */
  names: ('Customers' | 'Suppliers' | 'Staff' | 'Products')[];
  /** Shown in an empty chat, after its skills */
  questions: string[];
  /** What Local AI is told it is good at */
  expertise: string;
}

export const ASSISTANTS: Assistant[] = [
  {
    id: 'store',
    name: 'Store Assistant',
    icon: 'lucide:sparkles',
    about: 'Knows everything in your shop',
    areas: ['stock', 'bills', 'khata', 'staff', 'cash', 'business'],
    tabs: [],
    names: ['Customers', 'Suppliers', 'Staff', 'Products'],
    questions: ["Today's sales summary", 'Which items are low on stock?'],
    expertise: '',
  },
  {
    id: 'billing',
    name: 'Billing and Stock',
    icon: 'lucide:receipt',
    about: 'Bills, prices, stock and orders to suppliers',
    areas: ['stock', 'bills'],
    tabs: ['POS', 'Inventory'],
    names: ['Products', 'Customers', 'Suppliers'],
    questions: ['How much did we sell today?', 'Which items are low on stock?', 'What sold the most this month?'],
    expertise: 'You are good at retail billing, pricing, margins, reorder levels and clearing old stock.',
  },
  {
    id: 'khata',
    name: 'Khata Assistant',
    icon: 'lucide:users',
    about: 'Udhar, payments, reminders and supplier dues',
    areas: ['khata'],
    modules: ['enableKhataCRM'],
    tabs: ['Khata'],
    names: ['Customers', 'Suppliers'],
    questions: ['Who has udhar pending?', 'How much do I owe suppliers?'],
    expertise:
      'You are good at udhar limits, polite payment reminders and keeping good terms with customers and suppliers.',
  },
  {
    id: 'staff',
    name: 'Staff and Cash',
    icon: 'lucide:wallet',
    about: 'Attendance, salary, expenses and the cash drawer',
    areas: ['staff', 'cash'],
    tabs: ['Payroll', 'Register'],
    names: ['Staff'],
    questions: [
      'Which staff are present today?',
      'How much cash is in the drawer?',
      'How much did I spend this month?',
    ],
    expertise: 'You are good at shop staff, attendance, salary and advances, daily cash counting and cutting expenses.',
  },
  {
    id: 'planner',
    name: 'Business Planner',
    icon: 'lucide:trending-up',
    about: 'Profit, targets, risks and plans from your own records',
    areas: ['business'],
    tabs: ['Accounting', 'Analytics'],
    names: ['Products'],
    questions: ['What is my profit this month?', 'What sold the most this month?'],
    expertise:
      'You are a strict business mentor. Point out weak ideas, hidden assumptions and risks, and ask for proof before agreeing.',
  },
];

export const STORE = ASSISTANTS[0];

export const assistantOf = (id: string | null | undefined): Assistant => ASSISTANTS.find((a) => a.id === id) ?? STORE;

/** The assistants this shop can use. One whose feature is switched off is left out. */
export function openAssistants(flags: AppFeatureFlags): Assistant[] {
  const on = (modules?: (keyof AppFeatureFlags)[]) => !modules || modules.some((module) => flags[module]);
  return ASSISTANTS.filter((a) => on(a.modules));
}

/** Something without an area, such as a backup, is for every assistant */
export const knows = (assistant: Assistant, areas: Area[] | undefined): boolean =>
  !areas?.length || areas.some((area) => assistant.areas.includes(area));

/** Who to ask about this. The Store Assistant when no other one is open for it. */
export const assistantFor = (areas: Area[], flags: AppFeatureFlags): Assistant =>
  openAssistants(flags).find((a) => a.id !== 'store' && knows(a, areas)) ?? STORE;

/** The assistant for the open page, or null on a page that belongs to none */
export const assistantOnPage = (tab: PrimaryTab, flags: AppFeatureFlags): Assistant | null =>
  openAssistants(flags).find((a) => a.tabs.includes(tab)) ?? null;
