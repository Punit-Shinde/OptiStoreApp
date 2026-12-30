import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { Text } from '../components/ui/Text';
import { useFieldErrors } from '../lib/useFieldErrors';
import { Skeleton } from '../components/ui/Skeleton';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore, type Customer, type CustomerTier } from '../lib/store';
import { Card } from '../components/ui/Card';
import { RankChart } from '../components/ui/Charts';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { getDatabase } from '../lib/db';
import {
  getContactBalances,
  recordKhataPayment,
  recordKhataCredit,
  getContactLedgerEntries,
  type LedgerEntryItem,
} from '../lib/khataEngine';
import { sendKhataReminderWhatsApp } from '../lib/messaging';
import { FIXED } from '../styles/global';
import { useStyles } from '../styles/useStyles';

export interface CustomersScreenProps {
  onKhataUpdated?: () => void;
}

export const CustomersScreen: React.FC<CustomersScreenProps> = ({ onKhataUpdated }) => {
  const { customers, addCustomer, updateCustomer, deleteCustomer, businessProfile, colors, themeMode, t } = useAppStore();
  const { s } = useStyles();
  const primaryContrast = colors.onPrimary;

  const [liveBalances, setLiveBalances] = useState<Map<string, number>>(new Map());

  // Modals
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [selectedContactForPay, setSelectedContactForPay] = useState<{ id: string; name: string } | null>(null);
  const [khataAction, setKhataAction] = useState<'PAYMENT' | 'CREDIT'>('PAYMENT');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'BANK'>('UPI');
  const [paymentNotes, setPaymentNotes] = useState('');

  // Statement Ledger Modal
  const [statementModalVisible, setStatementModalVisible] = useState(false);
  const [selectedContactForStatement, setSelectedContactForStatement] = useState<Customer | null>(null);
  const [statementEntries, setStatementEntries] = useState<LedgerEntryItem[]>([]);
  const [statementLoading, setStatementLoading] = useState(false);
  const { fail, field } = useFieldErrors(modalVisible, paymentModalVisible, khataAction);

  // Form State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [tier, setTier] = useState<CustomerTier>('Standard');
  const [gstin, setGstin] = useState('');
  const [stateCode, setStateCode] = useState('27');
  const [creditLimit, setCreditLimit] = useState('20000');

  // Load dynamic balances using covering index aggregation
  const loadDynamicBalances = useCallback(async () => {
    try {
      const db = await getDatabase();
      const balances = await getContactBalances(db, 'CUSTOMER');
      const balanceMap = new Map<string, number>();
      balances.forEach((b) => {
        balanceMap.set(b.id, b.calculatedBalance);
      });
      setLiveBalances(balanceMap);
      onKhataUpdated?.();
    } catch (err) {
      console.error('[CustomersScreen] Failed to load dynamic balances:', err);
    }
  }, [onKhataUpdated]);

  useEffect(() => {
    loadDynamicBalances();
  }, [loadDynamicBalances, customers]);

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
    setStateCode(c.stateCode || businessProfile.stateCode || '27');
    setCreditLimit(c.creditLimit ? String(c.creditLimit) : '20000');
    setModalVisible(true);
  };

  const openStatementModal = async (c: Customer) => {
    setSelectedContactForStatement(c);
    setStatementLoading(true);
    setStatementModalVisible(true);
    try {
      const db = await getDatabase();
      const entries = await getContactLedgerEntries(db, c.id);
      setStatementEntries(entries);
    } catch (err) {
      console.warn('[CustomersScreen] Statement load error:', err);
    } finally {
      setStatementLoading(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      return fail('name', 'Enter the customer or business name.');
    }

    const payload = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
      status: tier === 'VIP' ? ('VIP' as const) : ('Active' as const),
      tier,
      gstin: gstin.trim(),
      stateCode: stateCode.trim() || businessProfile.stateCode || '27',
      creditLimit: parseFloat(creditLimit) || 0,
    };

    if (editingId) {
      await updateCustomer(editingId, payload);
    } else {
      await addCustomer(payload);
    }

    setModalVisible(false);
    await loadDynamicBalances();
  };

  const handleDelete = (id: string, custName: string) => {
    setModalVisible(false);
    // iOS cannot show the confirmation while the edit sheet is still closing
    setTimeout(() => Alert.alert(
      'Delete Customer',
      `Delete customer profile ${custName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteCustomer(id);
            await loadDynamicBalances();
          },
        },
      ]
    ), Platform.OS === 'ios' ? 400 : 0);
  };

  // WhatsApp Payment Reminder
  const handleSendReminder = async (cust: Customer, balanceRupees: number) => {
    if (balanceRupees <= 0) {
      Alert.alert('No Due Balance', 'This customer has zero outstanding balance.');
      return;
    }
    await sendKhataReminderWhatsApp({
      customerName: cust.name,
      phone: cust.phone,
      amountRupees: balanceRupees,
      tradeName: businessProfile.tradeName || 'Store Counter',
      upiId: businessProfile.upiId,
    });
  };

  // Record Repayment
  const handleRecordPayment = async () => {
    if (!selectedContactForPay) return;
    const amtRupees = parseFloat(paymentAmount) || 0;
    if (amtRupees <= 0) {
      return fail('amount', 'Enter an amount above 0.');
    }

    try {
      const db = await getDatabase();
      const amtPaise = Math.round(amtRupees * 100);

      if (khataAction === 'CREDIT') {
        await recordKhataCredit(db, {
          contactId: selectedContactForPay.id,
          amountPaise: amtPaise,
          notes: paymentNotes.trim(),
        });
      } else {
        await recordKhataPayment(db, {
          contactId: selectedContactForPay.id,
          contactType: 'CUSTOMER',
          amountPaise: amtPaise,
          paymentMode,
          notes: paymentNotes.trim() || `Khata clearance via ${paymentMode}`,
        });
      }

      setPaymentModalVisible(false);
      setPaymentAmount('');
      setPaymentNotes('');
      await loadDynamicBalances();
      if (khataAction === 'CREDIT') {
        Alert.alert('Credit Given', `₹${amtRupees.toFixed(2)} added to what ${selectedContactForPay.name} owes you.`);
      } else {
        Alert.alert('Payment Recorded', `₹${amtRupees.toFixed(2)} received from ${selectedContactForPay.name}.`);
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to save this Khata entry.');
    }
  };

  const owing = customers
    .map((c) => ({ customer: c, due: liveBalances.get(c.id) ?? Math.round((c.currentBalance || 0) * 100) }))
    .filter((x) => x.due > 0)
    .sort((a, b) => b.due - a.due)
    .slice(0, 5);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Customer CRM & Khata ({customers.length})</Text>
          <Button title="+ Add Customer" size="sm" onPress={openAddModal} />
        </View>

        {owing.length > 1 && (
          <RankChart
            title="Who owes the most"
            items={owing.map(({ customer, due }) => ({
              id: customer.id,
              label: customer.name,
              value: due,
              onPress: () => openStatementModal(customer),
            }))}
            emptyText=""
          />
        )}

        {customers.length === 0 ? (
          <EmptyState
            icon="lucide:users"
            title="No customers added"
            description="Register customer profiles for wholesale billing, GST compliance, and credit balance tracking."
            actionLabel="+ Add Customer"
            onAction={openAddModal}
          />
        ) : (
          customers.map((c) => {
            // Dynamic covering-index balance (in Paise)
            const dynamicBalancePaise = liveBalances.get(c.id) ?? Math.round((c.currentBalance || 0) * 100);
            const dynamicBalanceRupees = dynamicBalancePaise / 100;
            const hasDue = dynamicBalanceRupees > 0;
            const isOverLimit = dynamicBalanceRupees > (c.creditLimit || 20000);

            return (
              <Card key={c.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={[styles.name, { color: colors.text }]}>{c.name}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 10, rowGap: 2, marginTop: 3 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <IconifyIcon name="lucide:phone" size={12} color={colors.textSecondary} />
                        <Text style={[styles.meta, { color: colors.textSecondary }]}>{c.phone || 'No phone'}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <IconifyIcon name="lucide:mail" size={12} color={colors.textSecondary} />
                        <Text style={[styles.meta, { color: colors.textSecondary }]}>{c.email || 'No email'}</Text>
                      </View>
                    </View>
                  </View>
                  <Badge
                    label={c.tier === 'Wholesale_Distributor' ? 'B2B Wholesale' : c.tier === 'VIP' ? 'VIP' : 'Standard'}
                    variant={c.tier === 'Wholesale_Distributor' ? 'primary' : c.tier === 'VIP' ? 'warning' : 'neutral'}
                  />
                </View>

                {/* Metrics Row */}
                <View style={[styles.statsRow, { backgroundColor: colors.surfaceElevated }]}>
                  <View>
                    <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Credit Limit</Text>
                    <Text style={[styles.statVal, { color: isOverLimit ? colors.danger : colors.text }]}>₹{(c.creditLimit || 20000).toLocaleString('en-IN')}</Text>
                    {isOverLimit && (
                      <Text style={[styles.statLabel, { color: colors.danger }]}>Over limit</Text>
                    )}
                  </View>
                  <View>
                    <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Lifetime Purchases</Text>
                    <Text style={[styles.statVal, { color: colors.text }]}>₹{Math.round(c.totalSpent).toLocaleString('en-IN')}</Text>
                  </View>
                  <View>
                    <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                      {hasDue ? t.khata.dueBalance('') : dynamicBalancePaise < 0 ? t.khata.advanceBalance('') : 'No Dues'}
                    </Text>
                    <Text style={[styles.statVal, { color: hasDue ? colors.danger : colors.success }]}>
                      ₹{Math.abs(dynamicBalanceRupees).toFixed(2)}
                    </Text>
                  </View>
                </View>

                {/* Action Buttons: Statement, WhatsApp & Collect Payment */}
                <View style={styles.quickKhataActions}>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                    activeOpacity={0.8}
                    onPress={() => openStatementModal(c)}
                  >
                    <IconifyIcon name="lucide:file-text" size={14} color={colors.text} />
                    <Text style={[styles.actionBtnText, { color: colors.text }]}>Statement</Text>
                  </TouchableOpacity>

                  {hasDue && (
                    <TouchableOpacity
                      style={[styles.actionBtn, s.fillWhatsapp]}
                      activeOpacity={0.8}
                      onPress={() => handleSendReminder(c, dynamicBalanceRupees)}
                    >
                      <IconifyIcon name="lucide:message-circle" size={14} color={FIXED.ink} />
                      <Text style={[styles.actionBtnText, s.textOnWhatsapp]}>{t.khata.sendReminder}</Text>
                    </TouchableOpacity>
                  )}

                  {(['PAYMENT', 'CREDIT'] as const).map((action) => {
                    const isPayment = action === 'PAYMENT';
                    const isMain = isPayment === hasDue;
                    return (
                      <TouchableOpacity
                        key={action}
                        style={[
                          styles.actionBtn,
                          {
                            backgroundColor: isMain ? colors.primary : colors.surfaceElevated,
                            borderColor: isMain ? colors.primary : colors.border,
                          },
                        ]}
                        activeOpacity={0.8}
                        onPress={() => {
                          setSelectedContactForPay({ id: c.id, name: c.name });
                          setKhataAction(action);
                          setPaymentNotes('');
                          setPaymentAmount(isPayment && hasDue ? dynamicBalanceRupees.toFixed(2) : '');
                          setPaymentModalVisible(true);
                        }}
                      >
                        <IconifyIcon
                          name={isPayment ? 'lucide:check-circle-2' : 'lucide:arrow-up-right'}
                          size={14}
                          color={isMain ? primaryContrast : colors.text}
                        />
                        <Text style={[styles.actionBtnText, { color: isMain ? primaryContrast : colors.text }]}>
                          {isPayment ? t.khata.gotPaymentBtn : t.khata.giveCreditBtn}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={[styles.cardFooter, { borderTopColor: colors.divider }]}>
                  <Text style={[styles.gstText, { color: colors.textSecondary }]}>
                    GSTIN: {c.gstin || 'None'} • State: {c.stateCode || businessProfile.stateCode || '27'}
                  </Text>
                  <View style={{ flexDirection: 'row' }}>
                    <TouchableOpacity onPress={() => openEditModal(c)}>
                      <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* Add / Edit Customer Profile Modal */}
      <Modal
        visible={modalVisible}
        title={editingId ? 'Edit Customer Profile' : 'Add New Customer'}
        onClose={() => setModalVisible(false)}
      >
        <Input label="Customer / Business Name *" value={name} {...field('name', setName)} placeholder="Maharashtra Auto Spares" />
        <Input label="Phone Number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+91 98000 00000" />
        <Input label="Email Address" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="buyer@example.com" />
        <Input label="GSTIN (15 Digits)" value={gstin} onChangeText={setGstin} autoCapitalize="characters" placeholder="27AAAAA0000A1Z5" />
        <Input label="State Code" value={stateCode} onChangeText={setStateCode} keyboardType="numeric" placeholder="27" />
        <Input label="Credit Limit (₹)" value={creditLimit} onChangeText={setCreditLimit} keyboardType="numeric" placeholder="20000" />

        <Text style={[styles.formLabel, { color: colors.text }]}>Customer Tier Classification</Text>
        <View style={styles.tierRow}>
          {[
            { id: 'Standard', label: 'Standard Retail' },
            { id: 'VIP', label: 'VIP Customer' },
            { id: 'Wholesale_Distributor', label: 'B2B Wholesale' },
          ].map((t) => (
            <TouchableOpacity
              key={t.id}
              style={[
                styles.tierChip,
                { backgroundColor: tier === t.id ? colors.primary : colors.inputBg },
              ]}
              onPress={() => setTier(t.id as CustomerTier)}
            >
              <Text style={{ color: tier === t.id ? primaryContrast : colors.text, fontSize: 11, fontWeight: '700' }}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Button title={editingId ? 'Save Changes' : 'Create Profile'} variant="primary" style={{ marginTop: 14 }} onPress={handleSave} />

        {editingId && (
          <Button
            title="Delete Customer"
            icon={<IconifyIcon name="lucide:trash-2" size={14} color={colors.danger} />}
            variant="ghost"
            style={{ marginTop: 8 }}
            textStyle={{ color: colors.danger }}
            onPress={() => handleDelete(editingId, name)}
          />
        )}
      </Modal>

      {/* Khata Entry Modal: payment received or credit given */}
      <Modal
        visible={paymentModalVisible}
        title={`${khataAction === 'CREDIT' ? 'Give Credit' : 'Record Payment'}: ${selectedContactForPay?.name || ''}`}
        onClose={() => setPaymentModalVisible(false)}
      >
        <Input
          label={khataAction === 'CREDIT' ? 'Credit Amount (₹) *' : 'Payment / Deposit Amount (₹) *'}
          value={paymentAmount}
          {...field('amount', setPaymentAmount)}
          keyboardType="numeric"
          placeholder="500.00"
        />

        {khataAction === 'PAYMENT' && (
          <>
            <Text style={[styles.formLabel, { color: colors.text }]}>Payment Mode</Text>
            <View style={styles.tierRow}>
              {(['UPI', 'CASH', 'BANK'] as const).map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[
                    styles.tierChip,
                    { backgroundColor: paymentMode === m ? colors.primary : colors.inputBg },
                  ]}
                  onPress={() => setPaymentMode(m)}
                >
                  <Text style={{ color: paymentMode === m ? primaryContrast : colors.text, fontSize: 11.5, fontWeight: '700' }}>
                    {m === 'UPI' ? 'Store UPI' : m === 'CASH' ? 'Cash Till' : 'Bank Transfer'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        <Input
          label="Notes / Receipt Ref"
          value={paymentNotes}
          onChangeText={setPaymentNotes}
          placeholder={khataAction === 'CREDIT' ? 'e.g. Goods taken on udhar' : 'e.g. Cleared pending invoice'}
        />

        <Button
          title={khataAction === 'CREDIT' ? 'Confirm Credit (Udhar)' : 'Confirm Payment Received'}
          variant="primary"
          style={{ marginTop: 14 }}
          onPress={handleRecordPayment}
        />
      </Modal>

      {/* Chronological Statement / Ledger Modal */}
      <Modal
        visible={statementModalVisible}
        title={`Statement: ${selectedContactForStatement?.name || ''}`}
        onClose={() => setStatementModalVisible(false)}
      >
        {statementLoading ? (
          <Skeleton cards={3} />
        ) : statementEntries.length === 0 ? (
          <EmptyState icon="lucide:file-text" title="No entries yet" description="Credit given and payments received will show here." />
        ) : (
          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={{ gap: 8, paddingVertical: 6 }}>
              {statementEntries.map((entry) => {
                const isDebit = entry.entry_type === 'DEBIT';
                const dateStr = new Date(entry.created_at).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <View
                    key={entry.id}
                    style={[
                      styles.statementRow,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.statementDate, { color: colors.textSecondary }]}>{dateStr}</Text>
                      <Text style={[styles.statementNotes, { color: colors.text }]}>
                        {entry.notes || (isDebit ? 'Khata Sale' : 'Payment Received')}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text
                        style={[
                          styles.statementAmount,
                          { color: isDebit ? colors.danger : colors.success },
                        ]}
                      >
                        {isDebit ? '+' : '-'}₹{(entry.amount / 100).toFixed(2)}
                      </Text>
                      <Badge
                        label={isDebit ? 'DEBIT' : 'CREDIT'}
                        variant={isDebit ? 'danger' : 'success'}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        )}
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  card: {
    padding: 14,
    borderRadius: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  name: {
    fontSize: 15,
    fontWeight: '800',
  },
  meta: {
    fontSize: 11.5,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 10,
    borderRadius: 10,
    marginVertical: 8,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  statVal: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
    textAlign: 'center',
  },
  quickKhataActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 6,
  },
  actionBtn: {
    flexGrow: 1,
    flexBasis: '45%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
  },
  actionBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 6,
  },
  gstText: {
    fontSize: 11.5,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6,
  },
  tierRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  tierChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statementRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  statementDate: {
    fontSize: 10.5,
    marginBottom: 2,
  },
  statementNotes: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  statementAmount: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 2,
  },
});
