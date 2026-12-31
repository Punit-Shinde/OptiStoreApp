import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, TouchableOpacity, Platform, Modal as RNModal } from 'react-native';
import { Text } from '../components/ui/Text';
import { HIT_SLOP } from '../styles/global';
import { useFieldErrors } from '../lib/useFieldErrors';
import { LoadArea, startLoad, type LoadState } from '../components/ui/LoadArea';
import { Skeleton } from '../components/ui/Skeleton';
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
import { parseAmount } from '../lib/utils';
import {
  getContactBalances,
  recordKhataPayment,
  getContactLedgerEntries,
  type LedgerEntryItem,
} from '../lib/khataEngine';
import { suppliersStyles as styles } from '../styles/screens/suppliers';
import { useStyles } from '../styles/useStyles';

export interface SuppliersScreenProps {
  /** Card shown above the list */
  hero?: React.ReactNode;
  onKhataUpdated?: () => void;
}

export const SuppliersScreen: React.FC<SuppliersScreenProps> = ({ hero, onKhataUpdated }) => {
  const { suppliers, products, addSupplier, updateSupplier, deleteSupplier, colors, t, reloadFromDatabase } =
    useAppStore();
  const { s } = useStyles();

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
  const [load, setLoad] = useState<LoadState>('loading');
  const [statementLoading, setStatementLoading] = useState(false);
  const { fail, field } = useFieldErrors(modalVisible, paymentModalVisible);

  // Form State
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState('Raw Materials');
  const [address, setAddress] = useState('');

  const loadDynamicBalances = useCallback(async () => {
    setLoad(startLoad);
    try {
      const db = await getDatabase();
      const balances = await getContactBalances(db, 'SUPPLIER');
      const map = new Map<string, number>();
      balances.forEach((b) => {
        map.set(b.id, b.calculatedBalance);
      });
      setLiveBalances(map);
      setLoad('ready');
      onKhataUpdated?.();
    } catch (err) {
      console.error('[SuppliersScreen] Failed to load supplier balances:', err);
      setLoad('failed');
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
    setStatementEntries([]);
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

  const handleSave = async () => {
    if (!name.trim()) {
      return fail('name', 'Enter the contact person.');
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

    try {
      if (editingId) {
        await updateSupplier(editingId, payload);
      } else {
        await addSupplier(payload);
      }
    } catch (err: any) {
      Alert.alert('Supplier Not Saved', err?.message || 'Please try again.');
      return;
    }

    setModalVisible(false);
    await loadDynamicBalances();
  };

  const handleDelete = (id: string, supName: string) => {
    const due = (liveBalances.get(id) || 0) / 100;
    const dueNote = due > 0 ? ` You still owe them ₹${due.toFixed(2)}, which will no longer be in your totals.` : '';
    setModalVisible(false);
    // iOS cannot show the confirmation while the edit sheet is still closing
    setTimeout(
      () =>
        Alert.alert('Delete Supplier', `Delete vendor ${supName}?${dueNote}`, [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              await deleteSupplier(id);
              await loadDynamicBalances();
            },
          },
        ]),
      Platform.OS === 'ios' ? 400 : 0,
    );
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
    const amtRupees = parseAmount(paymentAmount);
    if (amtRupees <= 0) {
      return fail('amount', 'Enter an amount above 0.');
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
    <View style={[styles.container, s.fillCanvas]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {hero}
        <View style={styles.header}>
          <Text style={[styles.title, s.text]}>Suppliers ({suppliers.length})</Text>
          <View style={[s.horizontal, s.gap8]}>
            <Button
              title="Scan Slip"
              icon={<IconifyIcon name="lucide:file-scan" size={15} color={colors.text} />}
              variant="outline"
              size="sm"
              onPress={handleScanVendorSlip}
            />
            <Button
              title="Add Supplier"
              icon={<IconifyIcon name="lucide:plus" size={15} color={colors.onPrimary} />}
              variant="primary"
              size="sm"
              onPress={openAddModal}
            />
          </View>
        </View>

        <LoadArea
          state={load}
          skeleton={<Skeleton avatar cards={Math.min(suppliers.length, 4)} />}
          onRetry={loadDynamicBalances}
          style={s.gap12}
        >
          {suppliers.length === 0 ? (
            <EmptyState
              icon="lucide:truck"
              illustration="suppliers"
              title="No suppliers registered"
              description="Add vendor profiles to link inventory items to suppliers and scan procurement slips."
              actionLabel="+ Add Supplier"
              onAction={openAddModal}
            />
          ) : (
            suppliers.map((supplier) => {
              const suppliedItemsCount = products.filter((p) => p.supplierId === supplier.id).length;
              const payablePaise = liveBalances.get(supplier.id) || 0;
              const payableRupees = payablePaise / 100;
              const hasPayable = payableRupees > 0;

              return (
                <Card key={supplier.id} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <View style={[s.avatarCircle, s.mr10]}>
                      <Text style={s.avatarText}>{(supplier.name || 'S').slice(0, 1).toUpperCase()}</Text>
                    </View>
                    <View style={[s.fill, s.mr8]}>
                      <Text style={[styles.name, s.text]}>{supplier.name}</Text>
                      <Text style={[styles.company, s.textMuted]} numberOfLines={1}>
                        {supplier.company} • {supplier.category}
                      </Text>
                    </View>
                    <View style={s.alignEnd}>
                      <Text style={[styles.statLabel, s.textMuted]}>
                        {payableRupees < 0 ? t.khata.advanceBalance('') : 'Payable'}
                      </Text>
                      <Text style={[styles.statVal, hasPayable ? s.textWarning : s.textSuccess]}>
                        ₹{Math.abs(payableRupees).toFixed(2)}
                      </Text>
                    </View>
                  </View>

                  {/* Action Buttons: Statement & Pay Vendor */}
                  <View style={styles.quickActionsRow}>
                    <TouchableOpacity
                      style={[styles.actionBtn, s.fillButton, s.line]}
                      activeOpacity={0.8}
                      onPress={() => openStatementModal(supplier)}
                    >
                      <IconifyIcon name="lucide:file-text" size={14} color={colors.text} />
                      <Text style={[styles.actionBtnText, s.text]}>Statement</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.actionBtn, s.fillPrimary, s.linePrimary]}
                      activeOpacity={0.8}
                      onPress={() => {
                        setSelectedSupplierForPay(supplier);
                        setPaymentAmount(hasPayable ? payableRupees.toFixed(2) : '');
                        setPaymentModalVisible(true);
                      }}
                    >
                      <IconifyIcon name="lucide:arrow-up-right" size={14} color={colors.onPrimary} />
                      <Text style={[styles.actionBtnText, s.textOnPrimary]}>
                        {hasPayable ? 'Pay Vendor' : '+ Settlement'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={[styles.cardFooter, s.lineTop]}>
                    <Text style={[styles.itemCount, s.textMuted, s.fill]} numberOfLines={1}>
                      {suppliedItemsCount} {suppliedItemsCount === 1 ? 'product' : 'products'}
                      {supplier.phone ? ` • ${supplier.phone}` : ''}
                    </Text>
                    <TouchableOpacity
                      style={[s.pill, s.fillButton]}
                      hitSlop={HIT_SLOP}
                      onPress={() => openEditModal(supplier)}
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

      {/* Add / Edit Supplier Modal */}
      <Modal
        visible={modalVisible}
        title={editingId ? 'Edit Supplier' : 'Add New Supplier'}
        onClose={() => setModalVisible(false)}
      >
        <Input label="Contact Person Name *" value={name} {...field('name', setName)} placeholder="e.g. Ramesh Kumar" />
        <Input
          label="Company / Business Name"
          value={company}
          onChangeText={setCompany}
          placeholder="e.g. ABC Textiles Ltd."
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
          placeholder="vendor@example.com"
        />
        <Input
          label="Category"
          value={category}
          onChangeText={setCategory}
          placeholder="Raw Materials, Packaging, etc."
        />
        <Input label="Address" value={address} onChangeText={setAddress} placeholder="Vendor warehouse address" />

        <Button
          title={editingId ? 'Save Changes' : 'Create Supplier'}
          variant="primary"
          style={s.mt14}
          onPress={handleSave}
        />

        {editingId && (
          <Button
            title="Delete Supplier"
            icon={<IconifyIcon name="lucide:trash-2" size={14} color={colors.danger} />}
            variant="ghost"
            style={s.mt8}
            textStyle={s.textDanger}
            onPress={() => handleDelete(editingId, name)}
          />
        )}
      </Modal>

      {/* Disburse Outward Payment Modal */}
      <Modal
        visible={paymentModalVisible}
        title={`Pay Supplier: ${selectedSupplierForPay?.name || ''}`}
        onClose={() => setPaymentModalVisible(false)}
      >
        <Input
          label="Settlement Amount (₹) *"
          value={paymentAmount}
          {...field('amount', setPaymentAmount)}
          keyboardType="numeric"
          placeholder="1000.00"
        />

        <Text style={[styles.formLabel, s.text]}>Payment Mode</Text>
        <View style={styles.tierRow}>
          {(['BANK', 'UPI', 'CASH'] as const).map((m) => (
            <TouchableOpacity
              key={m}
              style={[styles.tierChip, paymentMode === m ? s.fillSelected : s.fillButton, s.border1]}
              onPress={() => setPaymentMode(m)}
            >
              <Text style={[paymentMode === m ? s.textSelected : s.text, s.size12, s.weight700]}>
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
          style={s.mt14}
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
          <Skeleton cards={3} />
        ) : statementEntries.length === 0 ? (
          <EmptyState
            icon="lucide:file-text"
            title="No entries yet"
            description="Bills and payments for this vendor will show here."
          />
        ) : (
          <View style={[s.gap8, s.pv6]}>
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
                <View key={entry.id} style={[styles.statementRow, s.fillElevated, s.line]}>
                  <View style={s.fill}>
                    <Text style={[styles.statementDate, s.textMuted]}>{dateStr}</Text>
                    <Text style={[styles.statementNotes, s.text]}>
                      {entry.notes || (isCredit ? 'Inward Vendor Bill' : 'Payment made')}
                    </Text>
                  </View>
                  <View style={s.alignEnd}>
                    <Text style={[styles.statementAmount, isCredit ? s.textWarning : s.textSuccess]}>
                      {isCredit ? '+' : '-'}₹{(entry.amount / 100).toFixed(2)}
                    </Text>
                    <Badge label={isCredit ? 'BILL DUE' : 'SETTLED'} variant={isCredit ? 'warning' : 'success'} />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </Modal>

      {/* Scan Review Staging Fullscreen Modal */}
      {scanResult && (
        <RNModal visible={reviewModalVisible} animationType="slide" onRequestClose={() => setReviewModalVisible(false)}>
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
        </RNModal>
      )}
    </View>
  );
};
