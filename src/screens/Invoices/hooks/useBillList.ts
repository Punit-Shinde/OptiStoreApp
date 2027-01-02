import { useMemo } from 'react';
import { localDateString } from '../../../lib/utils';
import { type Invoice, useAppStore } from '../../../lib/store';
import { isSettled } from '../shared';
import { typed, useFields } from '../../../stores/useFields';

type InvoiceFilter = 'ALL' | 'PAID' | 'PENDING' | 'TODAY';

// Udhar bills are settled in Khata, not one by one, so they stay listed as given on credit
const isUnpaid = (inv: Invoice) => inv.status === 'Pending' || (isSettled(inv) && !!inv.khataAmount);

const isPaid = (inv: Invoice) => isSettled(inv) && !inv.khataAmount;

/** Past bills with their totals, search and filters */
export function useBillList() {
  const { invoices } = useAppStore('invoices');

  const [{ searchQuery, statusFilter }, { searchQuery: setSearchQuery, statusFilter: setStatusFilter }] = useFields(
    () => ({
      searchQuery: '',
      statusFilter: typed<InvoiceFilter>('ALL'),
    }),
  );

  // Today's date string matching standard YYYY-MM-DD format
  const todayStr = useMemo(() => localDateString(), []);

  // Summary Metrics
  const totalCount = invoices.length;
  const totalRevenue = invoices
    .filter((inv) => inv.status !== 'Cancelled')
    .reduce((sum, inv) => sum + (inv.totalAmount || 0) - (inv.refundedAmount || 0), 0);

  const pendingInvoices = invoices.filter(isUnpaid);
  const pendingAmount = pendingInvoices.reduce(
    (sum, inv) => sum + (inv.status === 'Pending' ? inv.totalAmount : inv.khataAmount || 0),
    0,
  );

  const paidCount = invoices.filter(isPaid).length;
  const pendingCount = pendingInvoices.length;
  const todayCount = invoices.filter((inv) => (inv.date || '').startsWith(todayStr)).length;

  // Filtered & Searched Invoices (Sorted newest first)
  const filteredInvoices = useMemo(() => {
    return [...invoices]
      .sort((a, b) => {
        const timeA = new Date(a.date).getTime() || 0;
        const timeB = new Date(b.date).getTime() || 0;
        return timeB - timeA;
      })
      .filter((inv) => {
        // Status filter
        if (statusFilter === 'PAID' && !isPaid(inv)) return false;
        if (statusFilter === 'PENDING' && !isUnpaid(inv)) return false;
        if (statusFilter === 'TODAY' && !(inv.date || '').startsWith(todayStr)) return false;

        // Search filter
        if (!searchQuery.trim()) return true;
        const query = searchQuery.toLowerCase().trim();
        return (
          inv.invoiceNumber.toLowerCase().includes(query) ||
          (inv.customerName || '').toLowerCase().includes(query) ||
          (inv.customerPhone || '').includes(query)
        );
      });
  }, [invoices, statusFilter, searchQuery, todayStr]);

  return {
    totalRevenue,
    totalCount,
    paidCount,
    pendingAmount,
    pendingCount,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    todayCount,
    filteredInvoices,
  };
}

export type BillList = ReturnType<typeof useBillList>;
