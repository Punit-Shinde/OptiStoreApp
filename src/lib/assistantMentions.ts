import type { AppFeatureFlags } from './businessConfig';
import type { Customer, Product, Supplier } from './store';

export interface Mention {
  label: string;
  /** Replaces the "@..." text in the message box */
  insert: string;
  detail?: string;
}

export interface MentionGroup {
  title: string;
  options: Mention[];
  /** How many more match but are not listed */
  more: number;
}

export interface MentionSources {
  customers: Customer[];
  suppliers: Supplier[];
  products: Product[];
  staff: { name: string; role: string }[];
}

const MAX_PER_GROUP = 6;

const STORE_DATA: (Mention & { module?: keyof AppFeatureFlags })[] = [
  { label: 'Sales report', insert: 'Sales this month', detail: 'Bills and money collected' },
  { label: 'Accounts', insert: 'Accounts this month', detail: 'Profit and loss' },
  { label: 'Expenses', insert: 'Expenses this month', detail: 'What you spent' },
  { label: 'GST', insert: 'GST this month', detail: 'On sales and purchases' },
  { label: 'Top sellers', insert: 'Top sellers this month', detail: 'What sold the most' },
  { label: 'Low stock', insert: 'Low stock', detail: 'Items to order' },
  { label: 'Udhar', insert: 'Udhar pending', detail: 'Who owes you', module: 'enableKhataCRM' },
  { label: 'Supplier dues', insert: 'Supplier dues', detail: 'What you owe', module: 'enableKhataCRM' },
  { label: 'Staff', insert: 'Staff today', detail: 'Attendance and pay', module: 'enableStaffPayroll' },
  { label: 'Cash drawer', insert: 'Cash drawer', detail: 'Cash that should be there', module: 'enableCashRegister' },
];

/** The text typed after "@", or null when no mention is being typed. An email address is not a mention. */
export function mentionSearch(input: string): string | null {
  return input.match(/(?:^|\s)@([^@]*)$/)?.[1] ?? null;
}

export function findMentions(search: string, from: MentionSources, flags: AppFeatureFlags): MentionGroup[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const group = (title: string, all: Mention[], max = MAX_PER_GROUP): MentionGroup => {
    const found = all.filter((m) => {
      const text = `${title === 'Staff' ? 'labour' : ''} ${title} ${m.label} ${m.detail || ''}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
    return { title, options: found.slice(0, max), more: Math.max(0, found.length - max) };
  };
  const named = (name: string, detail?: string): Mention => ({ label: name, insert: name, detail });
  return [
    group(
      'Store data',
      STORE_DATA.filter((d) => !d.module || flags[d.module]),
      STORE_DATA.length,
    ),
    ...(flags.enableKhataCRM
      ? [
          group(
            'Customers',
            from.customers.map((c) => named(c.name, c.phone)),
          ),
          group(
            'Suppliers',
            from.suppliers.map((s) => named(s.name, s.company !== s.name ? s.company : s.phone)),
          ),
        ]
      : []),
    ...(flags.enableStaffPayroll
      ? [
          group(
            'Staff',
            from.staff.map((s) => named(s.name, s.role)),
          ),
        ]
      : []),
    group(
      'Products',
      from.products.map((p) => named(p.name, `${p.stockQuantity} ${p.unit || 'pcs'} in stock`)),
    ),
  ].filter((g) => g.options.length);
}
