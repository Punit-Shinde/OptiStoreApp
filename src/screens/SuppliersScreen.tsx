import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore, type Supplier } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { scanAndParseDocument, type ScanResult } from '../lib/scannerEngine';
import { ScanReviewScreen } from './ScanReviewScreen';
import { getDatabase } from '../lib/db';
import {
  getContactBalances,
  recordKhataPayment,
  getContactLedgerEntries,
  type LedgerEntryItem,
} from '../lib/khataEngine';

export interface SuppliersScreenProps {
  onKhataUpdated?: () => void;
}

export const SuppliersScreen: React.FC<SuppliersScreenProps> = ({ onKhataUpdated }) => {
  const { suppliers, products, addSupplier, updateSupplier, deleteSupplier, colors, reloadFromDatabase } = useAppStore();
  const isDarkMode = colors.statusBarStyle === 'light-content';
  const primaryContrast = isDarkMode ? '#09090B' : '#FFFFFF';

  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Dynamic Balances State
  const [liveBalances, setLiveBalances] = useState<Map<string, number>>(new Map());

  // Scanner Staging State
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [reviewModalVisible, setReviewModalVisible] = useState(false);

  // Disburse Payment Modal State
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [selectedSupplierForPay, setSelectedSupplierForPay] = useState<Supplier | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'BANK'>('BANK');
  const [paymentNotes, setPaymentNotes] = useState('');

  // Statement Ledger Modal State
  const [statementModalVisible, setStatementModalVisible] = useState(false);
  const [selectedSupplierForStatement, setSelectedSupplierForStatement] = useState<Supplier | null>(null);
  const [statementEntries, setStatementEntries] = useState<LedgerEntryItem[]>([]);
  const [statementLoading, setStatementLoading] = useState(false);

  // Form State
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState('Raw Materials');
  const [address, setAddress] = useState('');

  const loadDynamicBalances = useCallback(async () => {
    try {
      const db = await getDatabase();
      const balances = await getContactBalances(db, 'SUPPLIER');
      const map = new Map<string, number>();
      balances.forEach((b) => {
        map.set(b.id, b.calculatedBalance);
      });
      setLiveBalances(map);
      onKhataUpdated?.();
    } catch (err) {
      console.error('[SuppliersScreen] Failed to load supplier balances:', err);
    }
  }, [onKhataUpdated]);

  useEffect(() => {
    loadDynamicBalances();
  }, [loadDynamicBalances, suppliers]);

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setCompany('');
    setEmail('');
    setPhone('');
    setCategory('Raw Materials');
    setAddress('');
    setModalVisible(true);
  };

  const openEditModal = (s: Supplier) => {
    setEditingId(s.id);
    setName(s.name);
    setCompany(s.company);
    setEmail(s.email);
    setPhone(s.phone);
    setCategory(s.category);
    setAddress(s.address);
    setModalVisible(true);
  };

  const openStatementModal = async (s: Supplier) => {
    setSelectedSupplierForStatement(s);
    setStatementLoading(true);
    setStatementModalVisible(true);
    try {
      const db = await getDatabase();
      const entries = await getContactLedgerEntries(db, s.id);
      setStatementEntries(entries);
    } catch (err) {
      console.warn('[SuppliersScreen] Statement load error:', err);
    } finally {
      setStatementLoading(false);
    }
  };

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert('Validation Error', 'Supplier name is required.');
      return;
    }

    const payload = {
      name: name.trim(),
      company: company.trim() || name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      category: category.trim(),
      address: address.trim(),
      status: 'Active' as const,
    };

    if (editingId) {
      updateSupplier(editingId, payload);
    } else {
      addSupplier(payload);
    }

    setModalVisible(false);
    loadDynamicBalances();
  };

  const handleDelete = (id: string, supName: string) => {
    setModalVisible(false);
    // iOS cannot show the confirmation while the edit sheet is still closing
    setTimeout(() => Alert.alert(
      'Delete Supplier',
      `Delete vendor ${supName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteSupplier(id);
            loadDynamicBalances();
          },
        },
      ]
    ), Platform.OS === 'ios' ? 400 : 0);
  };

  const handleScanVendorSlip = async () => {
    const result = await scanAndParseDocument();
    if (result) {
      setScanResult(result);
      setReviewModalVisible(true);
    }
  };

  const handleRecordVendorPayment = async () => {
    if (!selectedSupplierForPay) return;
    const amtRupees = parseFloat(paymentAmount) || 0;
    if (amtRupees <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid payment amount.');
      return;
    }

    try {
      const db = await getDatabase();
      const amtPaise = Math.round(amtRupees * 100);

      await recordKhataPayment(db, {
        contactId: selectedSupplierForPay.id,
        contactType: 'SUPPLIER',
        amountPaise: amtPaise,
        paymentMode,
        notes: paymentNotes.trim() || `Vendor settlement via ${paymentMode}`,
      });

      setPaymentModalVisible(false);
      setPaymentAmount('');
      setPaymentNotes('');
      await loadDynamicBalances();
      Alert.alert('Payment Logged', `₹${amtRupees.toFixed(2)} disbursed to ${selectedSupplierForPay.name}.`);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to disburse vendor payment.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Suppliers & Procurement ({suppliers.length})</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              title="Scan Slip"
              icon={<IconifyIcon name="lucide:file-scan" size={15} color={colors.text} />}
              variant="outline"
              size="sm"
              onPress={handleScanVendorSlip}
            />
            <Button
              title="+ Add"
              icon={<IconifyIcon name="lucide:plus" size={15} color={primaryContrast} />}
              variant="primary"
              size="sm"
              onPress={openAddModal}
            />
          </View>
        </View>

        {suppliers.length === 0 ? (
          <EmptyState
            title="No suppliers registered"
            description="Add vendor profiles to link inventory items to suppliers and scan procurement slips."
            actionLabel="+ Add Supplier"
            onAction={openAddModal}
          />
        ) : (
          suppliers.map((s) => {
            const suppliedItemsCount = products.filter((p) => p.supplierId === s.id).length;
            const payablePaise = liveBalances.get(s.id) || 0;
            const payableRupees = payablePaise / 100;
            const hasPayable = payableRupees > 0;

            return (
              <Card key={s.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={[styles.name, { color: colors.text }]}>{s.name}</Text>
                    <Text style={[styles.company, { color: colors.textSecondary }]}>{s.company}</Text>
                  </View>
                  <Badge label={s.category} variant="neutral" />
                </View>

                {/* Metrics Row: Linked SKUs & Outstanding Payable */}
                <View style={[styles.statsRow, { backgroundColor: colors.surfaceElevated }]}>
                  <View>
                    <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Linked SKUs</Text>
                    <Text style={[styles.statVal, { color: colors.text }]}>{suppliedItemsCount} {suppliedItemsCount === 1 ? 'product' : 'products'}</Text>
                  </View>
                  <View>
                    <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Outstanding Payable</Text>
                    <Text style={[styles.statVal, { color: hasPayable ? colors.warning : colors.success }]}>
                      ₹{payableRupees.toFixed(2)}
                    </Text>
                  </View>
                </View>

                {/* Action Buttons: Statement & Pay Vendor */}
                <View style={styles.quickActionsRow}>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                    activeOpacity={0.8}
                    onPress={() => openStatementModal(s)}
                  >
                    <IconifyIcon name="lucide:file-text" size={14} color={colors.text} />
                    <Text style={[styles.actionBtnText, { color: colors.text }]}>Statement</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                    activeOpacity={0.8}
                    onPress={() => {
                      setSelectedSupplierForPay(s);
                      setPaymentAmount(hasPayable ? payableRupees.toFixed(2) : '');
                      setPaymentModalVisible(true);
                    }}
                  >
                    <IconifyIcon name="lucide:arrow-up-right" size={14} color={primaryContrast} />
                    <Text style={[styles.actionBtnText, { color: primaryContrast }]}>
                      {hasPayable ? 'Pay Vendor' : '+ Settlement'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.metaRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <IconifyIcon name="lucide:phone" size={12} color={colors.textSecondary} />
                    <Text style={[styles.metaText, { color: colors.textSecondary }]}>{s.phone || 'No phone'}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <IconifyIcon name="lucide:mail" size={12} color={colors.textSecondary} />
                    <Text style={[styles.metaText, { color: colors.textSecondary }]}>{s.email || 'No email'}</Text>
                  </View>
                </View>

                <View style={[styles.cardFooter, { borderTopColor: colors.divider }]}>
                  <Text style={[styles.itemCount, { color: colors.textSecondary }]}>
                    {s.address || 'Standard vendor'}
                  </Text>
                  <View style={{ flexDirection: 'row' }}>
                    <TouchableOpacity onPress={() => openEditModal(s)}>
                      <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* Add / Edit Supplier Modal */}
      <Modal
        visible={modalVisible}
        title={editingId ? 'Edit Supplier' : 'Add New Supplier'}
        onClose={() => setModalVisible(false)}
      >
        <Input label="Contact Person Name *" value={name} onChangeText={setName} placeholder="e.g. Ramesh Kumar" />
        <Input label="Company / Business Name" value={company} onChangeText={setCompany} placeholder="e.g. ABC Textiles Ltd." />
        <Input label="Phone Number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+91 98000 00000" />
        <Input label="Email Address" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="vendor@example.com" />
        <Input label="Category" value={category} onChangeText={setCategory} placeholder="Raw Materials, Packaging, etc." />
        <Input label="Address" value={address} onChangeText={setAddress} placeholder="Vendor warehouse address" />

        <Button title={editingId ? 'Save Changes' : 'Create Supplier'} variant="primary" style={{ marginTop: 14 }} onPress={handleSave} />

        {editingId && (
          <Button
            title="Delete Supplier"
            icon={<IconifyIcon name="lucide:trash-2" size={14} color={colors.danger} />}
            variant="ghost"
            style={{ marginTop: 8 }}
            textStyle={{ color: colors.danger }}
            onPress={() => handleDelete(editingId, name)}
          />
        )}
      </Modal>

      {/* Disburse Outward Payment Modal */}
      <Modal
        visible={paymentModalVisible}
        title={`Disburse Payment: ${selectedSupplierForPay?.name || ''}`}
        onClose={() => setPaymentModalVisible(false)}
      >
        <Input
          label="Settlement Amount (₹) *"
          value={paymentAmount}
          onChangeText={setPaymentAmount}
          keyboardType="numeric"
          placeholder="1000.00"
        />

        <Text style={[styles.formLabel, { color: colors.text }]}>Payment Mode</Text>
        <View style={styles.tierRow}>
          {(['BANK', 'UPI', 'CASH'] as const).map((m) => (
            <TouchableOpacity
              key={m}
              style={[
                styles.tierChip,
                { backgroundColor: paymentMode === m ? colors.primary : colors.inputBg },
              ]}
              onPress={() => setPaymentMode(m)}
            >
              <Text style={{ color: paymentMode === m ? primaryContrast : colors.text, fontSize: 11.5, fontWeight: '700' }}>
                {m === 'BANK' ? 'Bank RTGS/NEFT' : m === 'UPI' ? 'Vendor UPI' : 'Cash Drawer'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Input
          label="Payment Reference / Notes"
          value={paymentNotes}
          onChangeText={setPaymentNotes}
          placeholder="e.g. UTR / Cheque #12345"
        />

        <Button
          title="Confirm & Record Disbursal"
          variant="primary"
          style={{ marginTop: 14 }}
          onPress={handleRecordVendorPayment}
        />
      </Modal>

      {/* Vendor Chronological Statement / Ledger Modal */}
      <Modal
        visible={statementModalVisible}
        title={`Vendor Ledger: ${selectedSupplierForStatement?.name || ''}`}
        onClose={() => setStatementModalVisible(false)}
      >
        {statementLoading ? (
          <View style={{ padding: 24, alignItems: 'center' }}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={{ color: colors.textSecondary, marginTop: 8, fontSize: 12 }}>Loading ledger history...</Text>
          </View>
        ) : statementEntries.length === 0 ? (
          <View style={{ padding: 20, alignItems: 'center' }}>
            <IconifyIcon name="lucide:file-text" size={36} color={colors.textTertiary} />
            <Text style={{ color: colors.textSecondary, marginTop: 8, fontSize: 13, fontWeight: '600' }}>
              No ledger entries recorded for this vendor.
            </Text>
          </View>
        ) : (
          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            <View style={{ gap: 8, paddingVertical: 6 }}>
              {statementEntries.map((entry) => {
                const isCredit = entry.entry_type === 'CREDIT';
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
                        {entry.notes || (isCredit ? 'Inward Vendor Bill' : 'Payment Disbursed')}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text
                        style={[
                          styles.statementAmount,
                          { color: isCredit ? colors.warning : colors.success },
                        ]}
                      >
                        {isCredit ? '+' : '-'}₹{(entry.amount / 100).toFixed(2)}
                      </Text>
                      <Badge
                        label={isCredit ? 'BILL DUE' : 'SETTLED'}
                        variant={isCredit ? 'warning' : 'success'}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        )}
      </Modal>

      {/* Scan Review Staging Modal */}
      {scanResult && (
        <Modal
          visible={reviewModalVisible}
          title="Document Scanner"
          onClose={() => setReviewModalVisible(false)}
        >
          <ScanReviewScreen
            scanResult={scanResult}
            onClose={() => setReviewModalVisible(false)}
            onSaved={async () => {
              setReviewModalVisible(false);
              setScanResult(null);
              await reloadFromDatabase();
              await loadDynamicBalances();
            }}
          />
        </Modal>
      )}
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
    marginBottom: 8,
  },
  name: {
    fontSize: 15,
    fontWeight: '800',
  },
  company: {
    fontSize: 12,
    marginTop: 2,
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
  quickActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 6,
  },
  actionBtn: {
    flex: 1,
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
  metaRow: {
    flexDirection: 'row',
    gap: 16,
    marginVertical: 4,
  },
  metaText: {
    fontSize: 11.5,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 8,
    marginTop: 6,
  },
  itemCount: {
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
