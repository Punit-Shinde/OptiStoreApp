import { useMemo } from 'react';
import { useAppStore } from '../../../lib/store';
import { useFields } from '../../../stores/useFields';

/** Choosing the customer for the bill */
export function useCustomerPicker() {
  const { customers } = useAppStore('customers');

  const [
    { customerModalVisible, customerSearchQuery },
    { customerModalVisible: setCustomerModalVisible, customerSearchQuery: setCustomerSearchQuery },
  ] = useFields(() => ({
    // Customer Selector Modal State
    customerModalVisible: false,
    customerSearchQuery: '',
  }));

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
