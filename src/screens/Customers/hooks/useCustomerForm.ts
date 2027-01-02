import { useFieldErrors } from '../../../lib/useFieldErrors';
import { type CustomerTier, type Customer, useAppStore } from '../../../lib/store';
import { cleanStateCode, getGstinState } from '../../../lib/taxEngine';
import { parseAmount } from '../../../lib/utils';
import { customAlert as Alert } from '../../../lib/customAlert';
import { Platform } from 'react-native';
import type { CustomerList } from './useCustomerList';
import { typed, useFields } from '../../../stores/useFields';

/** Adding, editing and deleting a customer */
export function useCustomerForm(customerList: CustomerList) {
  const { businessProfile, customers, updateCustomer, addCustomer, deleteCustomer } = useAppStore(
    'businessProfile',
    'customers',
    'updateCustomer',
    'addCustomer',
    'deleteCustomer',
  );
  const { loadDynamicBalances, liveBalances } = customerList;

  const [{ modalVisible, editingId }, { modalVisible: setModalVisible, editingId: setEditingId }] = useFields(() => ({
    // Modals
    modalVisible: false,
    editingId: typed<string | null>(null),
  }));
  const { fail, field } = useFieldErrors(modalVisible);

  const [
    { name, email, phone, address, tier, gstin, stateCode, creditLimit },
    {
      name: setName,
      email: setEmail,
      phone: setPhone,
      address: setAddress,
      tier: setTier,
      gstin: setGstin,
      stateCode: setStateCode,
      creditLimit: setCreditLimit,
    },
  ] = useFields(() => ({
    // Form State
    name: '',
    email: '',
    phone: '',
    address: '',
    tier: typed<CustomerTier>('Standard'),
    gstin: '',
    stateCode: '27',
    creditLimit: '20000',
  }));

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setEmail('');
    setPhone('');
    setAddress('');
    setTier('Standard');
    setGstin('');
    setStateCode(businessProfile.stateCode || '27');
    setCreditLimit('20000');
    setModalVisible(true);
  };

  const openEditModal = (c: Customer) => {
    setEditingId(c.id);
    setName(c.name);
    setEmail(c.email);
    setPhone(c.phone);
    setAddress(c.address);
    setTier(c.tier || 'Standard');
    setGstin(c.gstin || '');
    setStateCode(cleanStateCode(c.stateCode || businessProfile.stateCode || '27'));
    setCreditLimit(String(c.creditLimit ?? 20000));
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      return fail('name', 'Enter the customer or business name.');
    }

    const isNewGstin =
      gstin.trim().toUpperCase() !== (customers.find((c) => c.id === editingId)?.gstin || '').toUpperCase();
    if (gstin.trim() && isNewGstin && !getGstinState(gstin)) {
      return fail('gstin', 'This is not a valid GSTIN. It has 15 letters and numbers.');
    }
    if (parseAmount(creditLimit) < 0) return fail('limit', 'Enter 0 or more.');

    const payload = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
      status: tier === 'VIP' ? ('VIP' as const) : ('Active' as const),
      tier,
      gstin: gstin.trim().toUpperCase(),
      stateCode: stateCode.trim() || businessProfile.stateCode || '27',
      creditLimit: parseAmount(creditLimit),
    };

    try {
      if (editingId) {
        await updateCustomer(editingId, payload);
      } else {
        await addCustomer(payload);
      }
    } catch (err: any) {
      Alert.alert('Customer Not Saved', err?.message || 'Please try again.');
      return;
    }

    setModalVisible(false);
    await loadDynamicBalances();
  };

  const handleDelete = (id: string, custName: string) => {
    const due = (liveBalances.get(id) || 0) / 100;
    const dueNote = due > 0 ? ` They still owe you ₹${due.toFixed(2)}, which will no longer be in your totals.` : '';
    setModalVisible(false);
    // iOS cannot show the confirmation while the edit sheet is still closing
    setTimeout(
      () =>
        Alert.alert('Delete Customer', `Delete ${custName}?${dueNote}`, [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              await deleteCustomer(id);
              await loadDynamicBalances();
            },
          },
        ]),
      Platform.OS === 'ios' ? 400 : 0,
    );
  };

  return {
    openEditModal,
    modalVisible,
    editingId,
    setModalVisible,
    name,
    field,
    setName,
    phone,
    setPhone,
    email,
    setEmail,
    gstin,
    setGstin,
    setStateCode,
    stateCode,
    creditLimit,
    setCreditLimit,
    tier,
    setTier,
    handleSave,
    handleDelete,
    openAddModal,
  };
}

export type CustomerForm = ReturnType<typeof useCustomerForm>;
