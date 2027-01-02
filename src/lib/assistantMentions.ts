import { type Assistant, STORE } from './assistants';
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

/** The text typed after "@", or null when no mention is being typed. An email address is not a mention. */
export function mentionSearch(input: string): string | null {
  return input.match(/(?:^|\s)@([^@]*)$/)?.[1] ?? null;
}

export function findMentions(
  search: string,
  from: MentionSources,
  flags: AppFeatureFlags,
  assistant: Assistant = STORE,
): MentionGroup[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const group = (title: string, all: Mention[]): MentionGroup => {
    const found = all.filter((m) => {
      const text = `${title === 'Staff' ? 'labour' : ''} ${title} ${m.label} ${m.detail || ''}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
    return { title, options: found.slice(0, MAX_PER_GROUP), more: Math.max(0, found.length - MAX_PER_GROUP) };
  };
  const named = (name: string, detail?: string): Mention => ({ label: name, insert: name, detail });
  const place = (g: MentionGroup) => (assistant.names as string[]).indexOf(g.title);
  return [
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
  ]
    .filter((g) => g.options.length && place(g) >= 0)
    .sort((a, b) => place(a) - place(b));
}
