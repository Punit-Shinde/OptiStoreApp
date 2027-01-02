/** Searching, filtering and sorting the customer and supplier lists in Khata */

export type ContactFilter = 'all' | 'due';
export type ContactSort = 'newest' | 'due' | 'name';

export interface ContactListView {
  query: string;
  filter: ContactFilter;
  sort: ContactSort;
}

interface Contact {
  id: string;
  name: string;
  phone: string;
  /** Suppliers only */
  company?: string;
  /** Customers only */
  gstin?: string;
}

const digits = (text: string) => text.replace(/\D/g, '');

/** `duePaise` is what the customer owes the store, or what the store owes the supplier. The list comes newest first. */
export function arrangeContacts<T extends Contact>(
  contacts: readonly T[],
  duePaise: (contact: T) => number,
  { query, filter, sort }: ContactListView,
): T[] {
  const words = query.trim().toLowerCase();
  // "98765 43210" and "+91 9876543210" are the same number
  const number = /^[\d\s+()-]+$/.test(words) ? digits(words) : '';
  const found = contacts.filter(
    (c) =>
      (filter === 'all' || duePaise(c) > 0) &&
      (!words ||
        [c.name, c.company, c.gstin].some((text) => text?.toLowerCase().includes(words)) ||
        (!!number && digits(c.phone || '').includes(number))),
  );
  if (sort === 'due') return found.sort((a, b) => duePaise(b) - duePaise(a));
  if (sort === 'name') return found.sort((a, b) => a.name.localeCompare(b.name));
  return found;
}
