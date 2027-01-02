import { View, TouchableOpacity } from 'react-native';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { Text } from '../../../components/ui/Text';
import { payrollStyles as styles } from '../../../styles/screens/payroll';
import { useStyles } from '../../../styles/useStyles';

import type { StaffForm } from '../hooks/useStaffForm';

interface StaffFormModalProps {
  staffForm: StaffForm;
}

/** Add or edit a staff member */
export function StaffFormModal({ staffForm }: StaffFormModalProps) {
  const { s } = useStyles();
  const {
    staffFormVisible,
    staffFormId,
    setStaffFormVisible,
    name,
    field,
    setName,
    phone,
    setPhone,
    role,
    setRole,
    salaryType,
    setSalaryType,
    baseSalaryInput,
    setBaseSalaryInput,
    handleSaveStaff,
    editedStaff,
    handleDeactivateStaff,
  } = staffForm;

  return (
    <Modal
      visible={staffFormVisible}
      title={staffFormId ? 'Edit Staff' : 'Add Staff'}
      onClose={() => setStaffFormVisible(false)}
    >
      <Input label="Full Name *" value={name} {...field('name', setName)} placeholder="Example: Ramesh Patil" />
      <Input
        label="Phone Number"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        placeholder="+91 98000 00000"
      />
      <Input label="Job" value={role} onChangeText={setRole} placeholder="Example: Helper or Cashier" />

      <Text style={[styles.formLabel, s.text]}>Paid Per</Text>
      <View style={styles.typeRow}>
        {(['DAILY', 'MONTHLY'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.typeChip, salaryType === t && s.fillSelected, s.line]}
            onPress={() => setSalaryType(t)}
            accessibilityRole="button"
            accessibilityState={{ selected: salaryType === t }}
          >
            <Text style={[s.size12, s.weight700, salaryType === t ? s.textSelected : s.text]}>
              {t === 'DAILY' ? 'Day' : 'Month'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Input
        label={salaryType === 'DAILY' ? 'Pay per Day (₹) *' : 'Pay per Month (₹) *'}
        value={baseSalaryInput}
        {...field('salary', setBaseSalaryInput)}
        keyboardType="numeric"
        placeholder="500"
      />

      <Button
        title={staffFormId ? 'Save Changes' : 'Add Staff'}
        variant="primary"
        style={s.mt16}
        onPress={handleSaveStaff}
      />

      {editedStaff && (
        <Button
          title="Remove Staff"
          variant="outline"
          style={[s.mt10, s.lineDanger]}
          onPress={() => {
            setStaffFormVisible(false);
            handleDeactivateStaff(editedStaff);
          }}
        />
      )}
    </Modal>
  );
}
