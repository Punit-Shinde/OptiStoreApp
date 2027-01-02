import { Card } from '../../../components/ui/Card';
import { customersStyles as styles } from '../../../styles/screens/customers';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '../../../components/ui/Text';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { computed, HIT_SLOP } from '../../../styles/global';
import { type Customer, useAppStore } from '../../../lib/store';
import { useStyles } from '../../../styles/useStyles';
import type { CustomerList } from '../hooks/useCustomerList';
import type { KhataEntry } from '../hooks/useKhataEntry';
import type { CustomerForm } from '../hooks/useCustomerForm';

interface CustomerCardProps {
  customer: Customer;
  customerList: CustomerList;
  khataEntry: KhataEntry;
  customerForm: CustomerForm;
  isExpanded: boolean;
  setExpandedCustomerId: (id: string | null) => void;
  openStatementModal: (customer: Customer) => void;
}

/** One customer with what they owe and quick actions */
export function CustomerCard({
  customer: c,
  customerList,
  khataEntry,
  customerForm,
  isExpanded,
  setExpandedCustomerId,
  openStatementModal,
}: CustomerCardProps) {
  const { colors, t, businessProfile } = useAppStore('colors', 't', 'businessProfile');
  const { s } = useStyles();
  const { dueOf } = customerList;
  const {
    setSelectedContactForPay,
    setKhataAction,
    setPaymentNotes,
    setPaymentAmount,
    setPaymentModalVisible,
    handleSendReminder,
  } = khataEntry;
  const { openEditModal } = customerForm;

  // Dynamic covering-index balance (in Paise)
  const dynamicBalancePaise = dueOf(c);
  const dynamicBalanceRupees = dynamicBalancePaise / 100;
  const hasDue = dynamicBalanceRupees > 0;
  const limitVal = c.creditLimit ?? 20000;
  const isOverLimit = dynamicBalanceRupees > limitVal;
  const usagePct = limitVal > 0 ? Math.min(100, Math.round((Math.max(0, dynamicBalanceRupees) / limitVal) * 100)) : 0;

  return (
    <Card style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={[s.avatarCircle, s.mr10]}>
          <Text style={s.avatarText}>{(c.name || 'C').slice(0, 1).toUpperCase()}</Text>
        </View>
        <View style={[s.fill, s.mr8]}>
          <Text asIs style={[styles.name, s.text]}>
            {c.name}
          </Text>
          <View style={[s.row, s.gap4, s.mt3]}>
            <IconifyIcon name="lucide:phone" size={12} color={colors.textSecondary} />
            <Text style={[styles.meta, s.textMuted]}>{c.phone || 'No phone'}</Text>
          </View>
        </View>
        <View style={s.alignEnd}>
          <Text style={[styles.statLabel, s.textMuted]}>
            {hasDue ? t.khata.dueBalance('') : dynamicBalancePaise < 0 ? t.khata.advanceBalance('') : 'Nothing due'}
          </Text>
          <Text style={[styles.statVal, hasDue ? s.textDanger : s.textSuccess]}>
            ₹{Math.abs(dynamicBalanceRupees).toFixed(2)}
          </Text>
        </View>
      </View>

      {/* Visual Credit Utilization Bar */}
      {hasDue && (
        <View style={[s.gap4, s.mb8]}>
          <View style={s.progressTrack}>
            <View
              style={[
                s.progressFill,
                isOverLimit ? s.fillDanger : usagePct > 75 ? s.fillWarning : s.fillPrimary,
                computed.widthPercent(usagePct),
              ]}
            />
          </View>
          <Text style={[s.size12, isOverLimit ? s.textDanger : s.textMuted]}>
            {isOverLimit
              ? `Over ₹${limitVal.toLocaleString('en-IN')} limit`
              : `Limit used: ${usagePct}% of ₹${limitVal.toLocaleString('en-IN')}`}
          </Text>
        </View>
      )}

      {/* Focused Primary Actions */}
      <View style={styles.quickKhataActions}>
        <TouchableOpacity
          style={[styles.actionBtn, s.fillButton, s.line]}
          activeOpacity={0.8}
          onPress={() => openStatementModal(c)}
          accessibilityRole="button"
        >
          <IconifyIcon name="lucide:file-text" size={14} color={colors.text} />
          <Text style={[styles.actionBtnText, s.text]}>Statement</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBtn, s.fillPrimary, s.linePrimary]}
          activeOpacity={0.8}
          onPress={() => {
            const action = hasDue ? 'PAYMENT' : 'CREDIT';
            setSelectedContactForPay({ id: c.id, name: c.name });
            setKhataAction(action);
            setPaymentNotes('');
            setPaymentAmount(hasDue ? dynamicBalanceRupees.toFixed(2) : '');
            setPaymentModalVisible(true);
          }}
          accessibilityRole="button"
        >
          <IconifyIcon
            name={hasDue ? 'lucide:check-circle-2' : 'lucide:arrow-up-right'}
            size={14}
            color={colors.onPrimary}
          />
          <Text style={[styles.actionBtnText, s.textOnPrimary]}>
            {hasDue ? t.khata.gotPaymentBtn : t.khata.giveCreditBtn}
          </Text>
        </TouchableOpacity>
      </View>

      {isExpanded && (
        <View style={[s.fillRaised, s.rounded, s.p8, s.mt8, s.gap8]}>
          <View style={[styles.statsRow, s.fillElevated, s.mb0, s.mt0]}>
            <View style={s.fill}>
              <Text style={[styles.statLabel, s.textMuted]}>Tier</Text>
              <Text style={[styles.statVal, s.text]}>
                {c.tier === 'Wholesale_Distributor' ? 'Wholesale' : c.tier || 'Standard'}
              </Text>
            </View>
            <View style={s.fill}>
              <Text style={[styles.statLabel, s.textMuted]}>Lifetime</Text>
              <Text style={[styles.statVal, s.text]}>₹{Math.round(c.totalSpent).toLocaleString('en-IN')}</Text>
            </View>
            <View style={s.fill}>
              <Text style={[styles.statLabel, s.textMuted]}>Limit</Text>
              <Text style={[styles.statVal, s.text]}>₹{limitVal.toLocaleString('en-IN')}</Text>
            </View>
          </View>
          <Text style={[styles.gstText, s.textMuted]}>
            GSTIN: {c.gstin || 'None'} • State: {c.stateCode || businessProfile.stateCode || '27'}
            {c.email ? ` • ${c.email}` : ''}
          </Text>
          <View style={styles.quickKhataActions}>
            {hasDue && (
              <TouchableOpacity
                style={[styles.actionBtn, s.fillWhatsapp]}
                activeOpacity={0.8}
                onPress={() => handleSendReminder(c, dynamicBalanceRupees)}
                accessibilityRole="button"
              >
                <IconifyIcon name="lucide:message-circle" size={14} color={colors.success} />
                <Text style={[styles.actionBtnText, s.textOnWhatsapp]}>{t.khata.sendReminder}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.actionBtn, s.fillButton, s.line]}
              activeOpacity={0.8}
              onPress={() => {
                const action = hasDue ? 'CREDIT' : 'PAYMENT';
                setSelectedContactForPay({ id: c.id, name: c.name });
                setKhataAction(action);
                setPaymentNotes('');
                setPaymentAmount('');
                setPaymentModalVisible(true);
              }}
              accessibilityRole="button"
            >
              <IconifyIcon
                name={hasDue ? 'lucide:arrow-up-right' : 'lucide:check-circle-2'}
                size={14}
                color={colors.text}
              />
              <Text style={[styles.actionBtnText, s.text]}>
                {hasDue ? t.khata.giveCreditBtn : t.khata.gotPaymentBtn}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <View style={[styles.cardFooter, s.lineTop]}>
        <TouchableOpacity
          style={s.detailsToggle}
          hitSlop={HIT_SLOP}
          onPress={() => setExpandedCustomerId(isExpanded ? null : c.id)}
          accessibilityState={{ expanded: isExpanded }}
          accessibilityRole="button"
        >
          <Text style={s.detailsToggleText}>{isExpanded ? 'Hide Details' : 'More Details'}</Text>
          <IconifyIcon
            name={isExpanded ? 'lucide:chevron-up' : 'lucide:chevron-down'}
            size={14}
            color={colors.primary}
          />
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.pill, s.fillButton]}
          hitSlop={HIT_SLOP}
          onPress={() => openEditModal(c)}
          accessibilityRole="button"
        >
          <Text style={[s.pillText, s.textPrimary]}>Edit</Text>
        </TouchableOpacity>
      </View>
    </Card>
  );
}
