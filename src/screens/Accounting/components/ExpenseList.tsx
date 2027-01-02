import { Card } from '../../../components/ui/Card';
import { accountingStyles as styles } from '../../../styles/screens/accounting';
import { View, TouchableOpacity, Image } from 'react-native';
import { Text } from '../../../components/ui/Text';
import { Badge } from '../../../components/ui/Badge';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { getAbsoluteMediaPath } from '../../../lib/mediaEngine';
import { formatPaise } from '../../../lib/utils';
import { Button } from '../../../components/ui/Button';
import { EXPENSES_PAGE } from '../../../lib/expenses';
import { Modal } from '../../../components/ui/Modal';
import { useAppStore } from '../../../lib/store';
import { useStyles } from '../../../styles/useStyles';
import type { Accounts } from '../hooks/useAccounts';
import { typed, useFields } from '../../../stores/useFields';

interface ExpenseListProps {
  accounts: Accounts;
}

/** Expenses in the chosen period, with their photos */
export function ExpenseList({ accounts }: ExpenseListProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const { expenseCount, expenseList, showMoreExpenses } = accounts;

  const [{ viewingReceiptUri }, { viewingReceiptUri: setViewingReceiptUri }] = useFields(() => ({
    viewingReceiptUri: typed<string | null>(null),
  }));

  return (
    <>
      <Card style={[styles.sectionCard, s.fillCard]}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, s.text]}>Expenses</Text>
          <Badge label={`${expenseCount} saved`} variant="neutral" />
        </View>

        {expenseList.length === 0 ? (
          <Text style={[styles.emptyText, s.textMuted]}>
            No expenses in this period. Tap &quot;+ Expense&quot; to add rent, electricity, tea or repairs.
          </Text>
        ) : (
          expenseList.map((exp) => (
            <View key={exp.id} style={[styles.expRow, s.lineBottom]}>
              <View style={[s.iconCircleSm, s.mr10]}>
                <IconifyIcon name="lucide:file-text" size={14} color={colors.textSecondary} />
              </View>
              <View style={[s.fill, s.gap2]}>
                <Text style={[styles.expNotes, s.text]} numberOfLines={1}>
                  {exp.notes || 'Expense'}
                </Text>
                <View style={[s.row, s.gap8]}>
                  <Text style={[styles.expDate, s.textFaint]}>
                    {new Date(exp.created_at).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                  {exp.receipt_image_path && (
                    <TouchableOpacity
                      onPress={() => setViewingReceiptUri(getAbsoluteMediaPath(exp.receipt_image_path!))}
                      style={styles.receiptTag}
                      accessibilityRole="button"
                    >
                      <IconifyIcon name="lucide:image" size={11} color={colors.primary} />
                      <Text style={[styles.receiptTagText, s.textPrimary]}>Slip photo added</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
              <Text style={[styles.expAmount, s.text]}>-{formatPaise(exp.amount)}</Text>
            </View>
          ))
        )}
        {expenseCount > expenseList.length && (
          <Button
            title={`Show ${Math.min(EXPENSES_PAGE, expenseCount - expenseList.length)} More (${expenseCount - expenseList.length} left)`}
            variant="outline"
            size="sm"
            style={s.mt12}
            onPress={showMoreExpenses}
          />
        )}
      </Card>

      <Modal visible={Boolean(viewingReceiptUri)} title="Expense photo" onClose={() => setViewingReceiptUri(null)}>
        {!!viewingReceiptUri && (
          <View style={[s.alignCenter, s.p8]}>
            <Image source={{ uri: viewingReceiptUri }} style={[s.fullWidth, s.h360, s.rounded]} resizeMode="contain" />
            <Button title="Close" variant="outline" style={s.mt16} onPress={() => setViewingReceiptUri(null)} />
          </View>
        )}
      </Modal>
    </>
  );
}
