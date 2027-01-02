import { useState, useCallback, useEffect } from 'react';
import { type LoadState, startLoad } from '../../../components/ui/LoadArea';
import { type ContactListView, arrangeContacts } from '../../../lib/contactList';
import { getDatabase } from '../../../lib/db';
import { getContactBalances } from '../../../lib/khataEngine';
import { type Customer, useAppStore } from '../../../lib/store';
import type { CustomersScreenProps } from '../types';

/** Customers with what they owe, and the search, filter and order of the list */
export function useCustomerList({ onKhataUpdated }: Pick<CustomersScreenProps, 'onKhataUpdated'>) {
  const { customers } = useAppStore();

  const [liveBalances, setLiveBalances] = useState<Map<string, number>>(new Map());
  const [load, setLoad] = useState<LoadState>('loading');
  const [view, setView] = useState<ContactListView>({ query: '', filter: 'all', sort: 'newest' });

  // Load dynamic balances using covering index aggregation
  const loadDynamicBalances = useCallback(async () => {
    setLoad(startLoad);
    try {
      const db = await getDatabase();
      const balances = await getContactBalances(db, 'CUSTOMER');
      const balanceMap = new Map<string, number>();
      balances.forEach((b) => {
        balanceMap.set(b.id, b.calculatedBalance);
      });
      setLiveBalances(balanceMap);
      setLoad('ready');
      onKhataUpdated?.();
    } catch (err) {
      console.error('[CustomersScreen] Failed to load dynamic balances:', err);
      setLoad('failed');
    }
  }, [onKhataUpdated]);

  useEffect(() => {
    loadDynamicBalances();
  }, [loadDynamicBalances, customers]);

  const dueOf = (c: Customer) => liveBalances.get(c.id) ?? Math.round((c.currentBalance || 0) * 100);
  const owingCount = customers.filter((c) => dueOf(c) > 0).length;
  const shown = arrangeContacts(customers, dueOf, view);

  const owing = customers
    .map((c) => ({ customer: c, due: dueOf(c) }))
    .filter((x) => x.due > 0)
    .sort((a, b) => b.due - a.due)
    .slice(0, 5);

  const isShown = load === 'ready' || load === 'updating';

  return { loadDynamicBalances, liveBalances, dueOf, isShown, shown, load, owing, view, setView, owingCount };
}

export type CustomerList = ReturnType<typeof useCustomerList>;
