import { useState, useMemo } from 'react';
import { useAppStore } from '../../../lib/store';

/** Choosing the customer for the bill */
export function useCustomerPicker() {
  const { customers } = useAppStore();

  // Customer Selector Modal State
  const [customerModalVisible, setCustomerModalVisible] = useState(false);
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');

  // Filtered customer list for modal
  const filteredCustomers = useMemo(() => {
    const q = customerSearchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.gstin && c.gstin.toLowerCase().includes(q)),
    );
  }, [customerSearchQuery, customers]);

  return {
    customerModalVisible,
    setCustomerModalVisible,
    customerSearchQuery,
    setCustomerSearchQuery,
    filteredCustomers,
  };
}

export type CustomerPicker = ReturnType<typeof useCustomerPicker>;
