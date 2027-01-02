import { Modal } from '../../../components/ui/Modal';
import { View, TouchableOpacity, Image } from 'react-native';
import { Input } from '../../../components/ui/Input';
import { SelectField } from '../../../components/ui/SelectField';
import { Text } from '../../../components/ui/Text';
import { accountingStyles as styles } from '../../../styles/screens/accounting';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Button } from '../../../components/ui/Button';
import { useAppStore } from '../../../lib/store';
import { useStyles } from '../../../styles/useStyles';
import type { ExpenseForm } from '../hooks/useExpenseForm';

const EXPENSE_CATEGORIES = ['Rent', 'Electricity & Water', 'Wages', 'Tea & Pooja', 'Repairs', 'Other'] as const;

interface ExpenseFormModalProps {
  expenseForm: ExpenseForm;
}

/** Add an expense */
export function ExpenseFormModal({ expenseForm }: ExpenseFormModalProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const {
    expenseModalVisible,
    setExpenseModalVisible,
    expTitle,
    setExpTitle,
    expAmount,
    field,
    setExpAmount,
    expCategory,
    setExpCategory,
    expPaymentMode,
    setExpPaymentMode,
    handlePromptReceiptOptions,
    expReceiptUri,
    isSavingExpense,
    handleLogExpense,
  } = expenseForm;

  return (
    <Modal visible={expenseModalVisible} title="Add Expense" onClose={() => setExpenseModalVisible(false)}>
      <View>
        <Input
          label="What was it for? *"
          value={expTitle}
          onChangeText={setExpTitle}
          placeholder="Example: Mahavitaran Electricity Bill"
        />
        <Input
          label="Amount (₹) *"
          value={expAmount}
          {...field('amount', setExpAmount)}
          keyboardType="numeric"
          placeholder="1500.00"
        />

        <SelectField
          label="Category"
          value={expCategory}
          options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))}
          onChangeText={(c) => setExpCategory(c as typeof expCategory)}
        />
        <SelectField
          label="Paid From"
          value={expPaymentMode}
          options={[
            { value: 'CASH', label: 'Cash drawer' },
            { value: 'UPI', label: 'Store UPI' },
            { value: 'BANK', label: 'Bank' },
          ]}
          onChangeText={(m) => setExpPaymentMode(m as typeof expPaymentMode)}
        />

        {/* Receipt Image Picker */}
        <Text style={[styles.formLabel, s.text]}>Photo of the bill or slip</Text>
        <TouchableOpacity
          style={[styles.receiptPickerBox, s.fillElevated, s.line]}
          onPress={handlePromptReceiptOptions}
          accessibilityRole="button"
        >
          {expReceiptUri ? (
            <View style={styles.receiptPreviewContainer}>
              <Image source={{ uri: expReceiptUri }} style={styles.receiptThumb} />
              <View style={s.fill}>
                <Text style={[styles.receiptAttachTitle, s.text]}>Photo added</Text>
                <Text style={[styles.receiptAttachSub, s.textMuted]}>Tap to change it</Text>
              </View>
              <IconifyIcon name="lucide:check-circle" size={18} color={colors.success} />
            </View>
          ) : (
            <View style={styles.receiptPromptContainer}>
              <IconifyIcon name="lucide:camera" size={20} color={colors.textSecondary} />
              <Text style={[styles.receiptPromptText, s.textMuted]}>Add a photo (optional)</Text>
            </View>
          )}
        </TouchableOpacity>

        <Button
          title={isSavingExpense ? 'Saving...' : 'Save Expense'}
          variant="primary"
          style={[s.mt18, s.mb12]}
          disabled={isSavingExpense}
          onPress={handleLogExpense}
        />
      </View>
    </Modal>
  );
}
