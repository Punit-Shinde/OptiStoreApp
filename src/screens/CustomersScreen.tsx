import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore, type Customer, type CustomerTier } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { getDatabase } from '../lib/db';
import { getContactBalances, recordKhataPayment, type ContactBalance } from '../lib/khataEngine';
import { sendKhataReminderWhatsApp } from '../lib/messaging';

export const CustomersScreen: React.FC = () => {
  const { customers, addCustomer, updateCustomer, deleteCustomer, businessProfile, colors, themeMode } = useAppStore();
  const isDarkMode = colors.background === '#09090B' || colors.text === '#FAFAFA' || themeMode === 'dark';
  const primaryContrast = isDarkMode ? '#09090B' : '#FFFFFF';

  const [liveBalances, setLiveBalances] = useState<Map<string, number>>(new Map());

  // Modals
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [selectedContactForPay, setSelectedContactForPay] = useState<{ id: string; name: string } | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'BANK'>('UPI');
  const [paymentNotes, setPaymentNotes] = useState('');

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
    } catch (err) {
      console.error('[CustomersScreen] Failed to load dynamic balances:', err);
    }
  }, []);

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
    setStateCode('27');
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
    setStateCode(c.stateCode || '27');
    setCreditLimit(c.creditLimit ? String(c.creditLimit) : '20000');
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Validation Error', 'Customer name is required.');
      return;
    }

    const payload = {
      name,
      email,
      phone,
      address,
      status: tier === 'VIP' ? ('VIP' as const) : ('Active' as const),
      tier,
      gstin,
      stateCode,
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
    Alert.alert(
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
    );
  };

  // WhatsApp Payment Reminder
  const handleSendReminder = async (cust: Customer, balanceRupees: number) => {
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
      Alert.alert('Invalid Amount', 'Please enter a valid repayment amount.');
      return;
    }

    try {
      const db = await getDatabase();
      const amtPaise = Math.round(amtRupees * 100);

      await recordKhataPayment(db, {
        contactId: selectedContactForPay.id,
        contactType: 'CUSTOMER',
        amountPaise: amtPaise,
        paymentMode,
        notes: paymentNotes || `Khata clearance via ${paymentMode}`,
      });

      setPaymentModalVisible(false);
      setPaymentAmount('');
      setPaymentNotes('');
      await loadDynamicBalances();
      Alert.alert('Payment Recorded', `₹${amtRupees.toFixed(2)} credited to ${selectedContactForPay.name}'s Khata.`);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to record repayment.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Customer CRM & Khata ({customers.length})</Text>
          <Button title="+ Add Customer" size="sm" onPress={openAddModal} />
        </View>

        {customers.length === 0 ? (
          <EmptyState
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

            return (
              <Card key={c.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: colors.text }]}>{c.name}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 3 }}>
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
                    <Text style={[styles.statVal, { color: colors.text }]}>₹{(c.creditLimit || 20000).toLocaleString('en-IN')}</Text>
                  </View>
                  <View>
                    <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total Spent</Text>
                    <Text style={[styles.statVal, { color: colors.primary }]}>₹{Math.round(c.totalSpent).toLocaleString('en-IN')}</Text>
                  </View>
                  <View>
                    <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Dynamic Due</Text>
                    <Text style={[styles.statVal, { color: hasDue ? colors.danger : colors.success }]}>
                      ₹{dynamicBalanceRupees.toFixed(2)}
                    </Text>
                  </View>
                </View>

                {/* Quick Action Buttons: WhatsApp & Record Payment */}
                {hasDue && (
                  <View style={styles.quickKhataActions}>
                    <TouchableOpacity
                      style={[styles.whatsappBtn, { backgroundColor: '#25D366' }]}
                      activeOpacity={0.8}
                      onPress={() => handleSendReminder(c, dynamicBalanceRupees)}
                    >
                      <IconifyIcon name="lucide:message-circle" size={15} color="#FFFFFF" />
                      <Text style={styles.whatsappBtnText}>WhatsApp Reminder</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.payRecBtn, { backgroundColor: colors.primary }]}
                      activeOpacity={0.8}
                      onPress={() => {
                        setSelectedContactForPay({ id: c.id, name: c.name });
                        setPaymentAmount(dynamicBalanceRupees.toFixed(2));
                        setPaymentModalVisible(true);
                      }}
                    >
                      <IconifyIcon name="lucide:check-circle-2" size={15} color={primaryContrast} />
                      <Text style={[styles.payRecBtnText, { color: primaryContrast }]}>Collect Payment</Text>
                    </TouchableOpacity>
                  </View>
                )}

                <View style={[styles.cardFooter, { borderTopColor: colors.divider }]}>
                  <Text style={[styles.gstText, { color: colors.textSecondary }]}>
                    GSTIN: {c.gstin || 'None'} • State: {c.stateCode || '27'}
                  </Text>
                  <View style={{ flexDirection: 'row' }}>
                    <TouchableOpacity onPress={() => openEditModal(c)}>
                      <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(c.id, c.name)} style={{ marginLeft: 14 }}>
                      <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 13 }}>Delete</Text>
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
        <Input label="Customer / Business Name *" value={name} onChangeText={setName} placeholder="Maharashtra Auto Spares" />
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
              <Text style={{ color: tier === t.id ? (colors.background === '#09090B' || colors.text === '#FAFAFA' ? '#09090B' : '#FFFFFF') : colors.text, fontSize: 11, fontWeight: '700' }}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Button title={editingId ? 'Save Changes' : 'Create Profile'} variant="primary" style={{ marginTop: 14 }} onPress={handleSave} />
      </Modal>

      {/* Record Inward Khata Repayment Modal */}
      <Modal
        visible={paymentModalVisible}
        title={`Record Payment: ${selectedContactForPay?.name || ''}`}
        onClose={() => setPaymentModalVisible(false)}
      >
        <Input
          label="Repayment Amount (₹) *"
          value={paymentAmount}
          onChangeText={setPaymentAmount}
          keyboardType="numeric"
          placeholder="500.00"
        />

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
              <Text style={{ color: paymentMode === m ? (colors.background === '#09090B' || colors.text === '#FAFAFA' ? '#09090B' : '#FFFFFF') : colors.text, fontSize: 11.5, fontWeight: '700' }}>
                {m === 'UPI' ? 'Store UPI' : m === 'CASH' ? 'Cash Till' : 'Bank Transfer'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Input
          label="Notes / Receipt Ref"
          value={paymentNotes}
          onChangeText={setPaymentNotes}
          placeholder="e.g. Cleared pending invoice"
        />

        <Button
          title="Confirm & Credit Khata"
          variant="primary"
          style={{ marginTop: 14 }}
          onPress={handleRecordPayment}
        />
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
    gap: 8,
    marginVertical: 6,
  },
  whatsappBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    gap: 6,
  },
  whatsappBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  payRecBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    gap: 6,
  },
  payRecBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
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
});
