import { useCallback } from 'react';
import { type ContactListView, arrangeContacts } from '../../../lib/contactList';
import { type Customer, useAppStore } from '../../../lib/store';
import type { CustomersScreenProps } from '../types';
import { useStore } from 'zustand';
import { customerDues, NO_DUES } from '../../../stores/dues';
import { isFailed, isFirstLoad } from '../../../stores/resource';
import { useRead } from '../../../stores/useResource';
import { typed, useFields } from '../../../stores/useFields';

/** Customers with what they owe, and the search, filter and order of the list */
export function useCustomerList({ onKhataUpdated }: Pick<CustomersScreenProps, 'onKhataUpdated'>) {
  const { customers } = useAppStore('customers');

  const { status, data } = useStore(customerDues.store);
  const liveBalances = data ?? NO_DUES;
  const [{ view }, { view: setView }] = useFields(() => ({
    view: typed<ContactListView>({ query: '', filter: 'all', sort: 'newest' }),
  }));

  const loadDynamicBalances = useCallback(async () => {
    if (await customerDues.reload()) onKhataUpdated?.();
  }, [onKhataUpdated]);
  useRead(loadDynamicBalances, customers);

  const dueOf = (c: Customer) => liveBalances.get(c.id) ?? Math.round((c.currentBalance || 0) * 100);
  const owingCount = customers.filter((c) => dueOf(c) > 0).length;
  const shown = arrangeContacts(customers, dueOf, view);

  const owing = customers
    .map((c) => ({ customer: c, due: dueOf(c) }))
    .filter((x) => x.due > 0)
    .sort((a, b) => b.due - a.due)
    .slice(0, 5);

  const isShown = !isFirstLoad(status) && !isFailed(status);

  return { loadDynamicBalances, liveBalances, dueOf, isShown, shown, status, owing, view, setView, owingCount };
}

export type CustomerList = ReturnType<typeof useCustomerList>;
