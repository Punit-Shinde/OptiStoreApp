import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { Text } from '../components/ui/Text';
import { useFieldErrors } from '../lib/useFieldErrors';
import { LoadArea, startLoad, type LoadState } from '../components/ui/LoadArea';
import { Skeleton } from '../components/ui/Skeleton';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore, type Customer, type CustomerTier } from '../lib/store';
import { Card } from '../components/ui/Card';
import { RankChart } from '../components/ui/Charts';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { SelectField } from '../components/ui/SelectField';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { computed, HIT_SLOP } from '../styles/global';
import { getDatabase } from '../lib/db';
import { cleanStateCode, getGstinState, INDIAN_STATES } from '../lib/taxEngine';
import { parseAmount } from '../lib/utils';
import {
  getContactBalances,
  recordKhataPayment,
  recordKhataCredit,
  getContactLedgerEntries,
  type LedgerEntryItem,
} from '../lib/khataEngine';
import { sendKhataReminderWhatsApp } from '../lib/messaging';
import { useStyles } from '../styles/useStyles';
import { customersStyles as styles } from '../styles/screens/customers';

const STATES = INDIAN_STATES.map((state) => ({ value: state.code, label: state.name, detail: `Code ${state.code}` }));

export interface CustomersScreenProps {
  /** Card shown above the list */
  hero?: React.ReactNode;
  onKhataUpdated?: () => void;
}

export const CustomersScreen: React.FC<CustomersScreenProps> = ({ hero, onKhataUpdated }) => {
  const { customers, addCustomer, updateCustomer, deleteCustomer, businessProfile, colors, t, reloadFromDatabase } =
    useAppStore();
  const { s } = useStyles();

  const [liveBalances, setLiveBalances] = useState<Map<string, number>>(new Map());
  const [expandedCustomerId, setExpandedCustomerId] = useState<string | null>(null);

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
  const [load, setLoad] = useState<LoadState>('loading');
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
    setLoad(startLoad);
    try {
      const db = await getDatabase();
      const balances = await getContactBalances(db, 'CUSTOMER');
      const balanceMap = new Map<string, number>();
      balances.forEach((b) => {
        balanceMap.set(b.id, b.calculatedBalance);
      });
      setLiveBalances(balanceMap);
      setLoad('ready');
      onKhataUpdated?.();
    } catch (err) {
      console.error('[CustomersScreen] Failed to load dynamic balances:', err);
      setLoad('failed');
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
    setStateCode(cleanStateCode(c.stateCode || businessProfile.stateCode || '27'));
    setCreditLimit(String(c.creditLimit ?? 20000));
    setModalVisible(true);
  };

  const openStatementModal = async (c: Customer) => {
    setSelectedContactForStatement(c);
    setStatementEntries([]);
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
        Alert.alert('Delete Customer', `Delete customer profile ${custName}?${dueNote}`, [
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
    const amtRupees = parseAmount(paymentAmount);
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
      // The counter shows this due too
      await reloadFromDatabase();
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
    <View style={[styles.container, s.fillCanvas]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {hero}
        <View style={styles.header}>
          <Text style={[styles.title, s.text]}>Customers ({customers.length})</Text>
          <Button title="+ Add Customer" size="sm" onPress={openAddModal} />
        </View>

        <LoadArea
          state={load}
          skeleton={<Skeleton avatar cards={Math.min(customers.length, 4)} />}
          onRetry={loadDynamicBalances}
          style={s.gap12}
        >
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
              illustration="customers"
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
              const limitVal = c.creditLimit ?? 20000;
              const isOverLimit = dynamicBalanceRupees > limitVal;
              const usagePct =
                limitVal > 0 ? Math.min(100, Math.round((Math.max(0, dynamicBalanceRupees) / limitVal) * 100)) : 0;
              const isExpanded = expandedCustomerId === c.id;

              return (
                <Card key={c.id} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <View style={[s.avatarCircle, s.mr10]}>
                      <Text style={s.avatarText}>{(c.name || 'C').slice(0, 1).toUpperCase()}</Text>
                    </View>
                    <View style={[s.fill, s.mr8]}>
                      <Text style={[styles.name, s.text]}>{c.name}</Text>
                      <View style={[s.row, s.gap4, s.mt3]}>
                        <IconifyIcon name="lucide:phone" size={12} color={colors.textSecondary} />
                        <Text style={[styles.meta, s.textMuted]}>{c.phone || 'No phone'}</Text>
                      </View>
                    </View>
                    <View style={s.alignEnd}>
                      <Text style={[styles.statLabel, s.textMuted]}>
                        {hasDue
                          ? t.khata.dueBalance('')
                          : dynamicBalancePaise < 0
                            ? t.khata.advanceBalance('')
                            : 'Settled'}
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
                          <Text style={[styles.statVal, s.text]}>
                            ₹{Math.round(c.totalSpent).toLocaleString('en-IN')}
                          </Text>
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
                    >
                      <Text style={[s.pillText, s.textPrimary]}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                </Card>
              );
            })
          )}
        </LoadArea>
      </ScrollView>

      {/* Add / Edit Customer Profile Modal */}
      <Modal
        visible={modalVisible}
        title={editingId ? 'Edit Customer Profile' : 'Add New Customer'}
        onClose={() => setModalVisible(false)}
      >
        <Input
          label="Customer / Business Name *"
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
          label="GSTIN (15 Digits)"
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
          label="Credit Limit (₹)"
          value={creditLimit}
          {...field('limit', setCreditLimit)}
          keyboardType="numeric"
          placeholder="20000"
        />

        <Text style={[styles.formLabel, s.text]}>Customer Tier Classification</Text>
        <View style={styles.tierRow}>
          {[
            { id: 'Standard', label: 'Standard Retail' },
            { id: 'VIP', label: 'VIP Customer' },
            { id: 'Wholesale_Distributor', label: 'B2B Wholesale' },
          ].map((t) => (
            <TouchableOpacity
              key={t.id}
              style={[styles.tierChip, tier === t.id ? s.fillSelected : s.fillButton, s.border1]}
              onPress={() => setTier(t.id as CustomerTier)}
            >
              <Text style={[tier === t.id ? s.textSelected : s.text, s.size11, s.weight700]}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Button
          title={editingId ? 'Save Changes' : 'Create Profile'}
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
            <Text style={[styles.formLabel, s.text]}>Payment Mode</Text>
            <View style={styles.tierRow}>
              {(['UPI', 'CASH', 'BANK'] as const).map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[styles.tierChip, paymentMode === m ? s.fillSelected : s.fillButton, s.border1]}
                  onPress={() => setPaymentMode(m)}
                >
                  <Text style={[paymentMode === m ? s.textSelected : s.text, s.size12, s.weight700]}>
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
          style={s.mt14}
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
          <EmptyState
            icon="lucide:file-text"
            title="No entries yet"
            description="Credit given and payments received will show here."
          />
        ) : (
          <View style={[s.gap8, s.pv6]}>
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
                <View key={entry.id} style={[styles.statementRow, s.fillElevated, s.line]}>
                  <View style={s.fill}>
                    <Text style={[styles.statementDate, s.textMuted]}>{dateStr}</Text>
                    <Text style={[styles.statementNotes, s.text]}>
                      {entry.notes || (isDebit ? 'Khata Sale' : 'Payment Received')}
                    </Text>
                  </View>
                  <View style={s.alignEnd}>
                    <Text style={[styles.statementAmount, isDebit ? s.textDanger : s.textSuccess]}>
                      {isDebit ? '+' : '-'}₹{(entry.amount / 100).toFixed(2)}
                    </Text>
                    <Badge label={isDebit ? 'DEBIT' : 'CREDIT'} variant={isDebit ? 'danger' : 'success'} />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </Modal>
    </View>
  );
};
