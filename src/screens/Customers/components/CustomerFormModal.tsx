import { Modal } from '../../../components/ui/Modal';
import { Input } from '../../../components/ui/Input';
import { getGstinState, INDIAN_STATES } from '../../../lib/taxEngine';
import { SelectField } from '../../../components/ui/SelectField';
import { Text } from '../../../components/ui/Text';
import { customersStyles as styles } from '../../../styles/screens/customers';
import { View, TouchableOpacity } from 'react-native';
import { type CustomerTier, useAppStore } from '../../../lib/store';
import { Button } from '../../../components/ui/Button';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { useStyles } from '../../../styles/useStyles';
import type { CustomerForm } from '../hooks/useCustomerForm';

const STATES = INDIAN_STATES.map((state) => ({ value: state.code, label: state.name, detail: `Code ${state.code}` }));

interface CustomerFormModalProps {
  customerForm: CustomerForm;
}

/** Add or edit a customer */
export function CustomerFormModal({ customerForm }: CustomerFormModalProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const {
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
  } = customerForm;

  return (
    <Modal
      visible={modalVisible}
      title={editingId ? 'Edit Customer' : 'Add New Customer'}
      onClose={() => setModalVisible(false)}
    >
      <Input
        label="Customer or Shop Name *"
        value={name}
        {...field('name', setName)}
        placeholder="Maharashtra Auto Spares"
      />
      <Input
        label="Phone Number"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        placeholder="+91 98000 00000"
      />
      <Input
        label="Email Address"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        placeholder="buyer@example.com"
      />
      <Input
        label="GSTIN (optional)"
        value={gstin}
        {...field('gstin', (value) => {
          setGstin(value);
          const state = getGstinState(value);
          if (state) setStateCode(state);
        })}
        autoCapitalize="characters"
        placeholder="27AAAAA0000A1Z5"
      />
      <SelectField
        label="State"
        value={stateCode}
        options={STATES}
        onChangeText={setStateCode}
        helperText="Decides which GST this customer's bills charge"
      />
      <Input
        label="Udhar Limit (₹)"
        value={creditLimit}
        {...field('limit', setCreditLimit)}
        keyboardType="numeric"
        placeholder="20000"
      />

      <Text style={[styles.formLabel, s.text]}>Customer Type</Text>
      <View style={styles.tierRow}>
        {[
          { id: 'Standard', label: 'Normal' },
          { id: 'VIP', label: 'VIP' },
          { id: 'Wholesale_Distributor', label: 'Wholesale' },
        ].map((choice) => (
          <TouchableOpacity
            key={choice.id}
            style={[styles.tierChip, tier === choice.id ? s.fillSelected : s.fillButton, s.border1]}
            onPress={() => setTier(choice.id as CustomerTier)}
            accessibilityRole="button"
            accessibilityState={{ selected: tier === choice.id }}
          >
            <Text style={[tier === choice.id ? s.textSelected : s.text, s.size12, s.weight700]}>{choice.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Button
        title={editingId ? 'Save Changes' : 'Add Customer'}
        variant="primary"
        style={s.mt14}
        onPress={handleSave}
      />

      {editingId && (
        <Button
          title="Delete Customer"
          icon={<IconifyIcon name="lucide:trash-2" size={14} color={colors.danger} />}
          variant="ghost"
          style={s.mt8}
          textStyle={s.textDanger}
          onPress={() => handleDelete(editingId, name)}
        />
      )}
    </Modal>
  );
}
