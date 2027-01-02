import React, { useCallback } from 'react';
import { View, TouchableOpacity, Platform, Modal as RNModal } from 'react-native';
import { Text } from '../components/ui/Text';
import { HIT_SLOP } from '../styles/global';
import { useFieldErrors } from '../lib/useFieldErrors';
import { LongList } from '../components/ui/LongList';
import { LoadArea } from '../components/ui/LoadArea';
import { Skeleton } from '../components/ui/Skeleton';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore, type Supplier } from '../lib/store';
import { tourScrollRef } from '../lib/tourTargets';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { ContactListTools } from '../components/khata/ContactListTools';
import { StatementModal } from '../components/khata/StatementModal';
import { arrangeContacts, type ContactListView } from '../lib/contactList';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { scanAndParseDocument, type ScanResult } from '../lib/scannerEngine';
import { ScanReviewScreen } from './ScanReviewScreen';
import { getDatabase } from '../lib/db';
import { parseAmount } from '../lib/utils';
import { recordKhataPayment } from '../lib/khataEngine';
import { suppliersStyles as styles } from '../styles/screens/suppliers';
import { useStyles } from '../styles/useStyles';
import { useStore } from 'zustand';
import { NO_DUES, supplierDues } from '../stores/dues';
import { isFailed, isFirstLoad } from '../stores/resource';
import { useRead } from '../stores/useResource';
import { typed, useFields } from '../stores/useFields';

export interface SuppliersScreenProps {
  /** Card shown above the list */
  hero?: React.ReactNode;
  onKhataUpdated?: () => void;
}

export const SuppliersScreen: React.FC<SuppliersScreenProps> = ({ hero, onKhataUpdated }) => {
  const { suppliers, products, addSupplier, updateSupplier, deleteSupplier, colors, t, refreshAfterSave } = useAppStore(
    'suppliers',
    'products',
    'addSupplier',
    'updateSupplier',
    'deleteSupplier',
    'colors',
    't',
    'refreshAfterSave',
  );
  const { s } = useStyles();

  const [{ modalVisible, editingId }, { modalVisible: setModalVisible, editingId: setEditingId }] = useFields(() => ({
    modalVisible: false,
    editingId: typed<string | null>(null),
  }));

  // Dynamic Balances State
  const { status, data } = useStore(supplierDues.store);
  const liveBalances = data ?? NO_DUES;

  const [
    {
      scanResult,
      reviewModalVisible,
      paymentModalVisible,
      selectedSupplierForPay,
      paymentAmount,
      paymentMode,
      paymentNotes,
      statementModalVisible,
      selectedSupplierForStatement,
      view,
    },
    {
      scanResult: setScanResult,
      reviewModalVisible: setReviewModalVisible,
      paymentModalVisible: setPaymentModalVisible,
      selectedSupplierForPay: setSelectedSupplierForPay,
      paymentAmount: setPaymentAmount,
      paymentMode: setPaymentMode,
      paymentNotes: setPaymentNotes,
      statementModalVisible: setStatementModalVisible,
      selectedSupplierForStatement: setSelectedSupplierForStatement,
      view: setView,
    },
  ] = useFields(() => ({
    // Scanner Staging State
    scanResult: typed<ScanResult | null>(null),
    reviewModalVisible: false,
    // Disburse Payment Modal State
    paymentModalVisible: false,
    selectedSupplierForPay: typed<Supplier | null>(null),
    paymentAmount: '',
    paymentMode: typed<'CASH' | 'UPI' | 'BANK'>('BANK'),
    paymentNotes: '',
    // Statement Ledger Modal State
    statementModalVisible: false,
    selectedSupplierForStatement: typed<Supplier | null>(null),
    view: typed<ContactListView>({ query: '', filter: 'all', sort: 'newest' }),
  }));
  const { fail, field } = useFieldErrors(modalVisible, paymentModalVisible);

  const [
    { name, company, email, phone, category, address },
    {
      name: setName,
      company: setCompany,
      email: setEmail,
      phone: setPhone,
      category: setCategory,
      address: setAddress,
    },
  ] = useFields(() => ({
    // Form State
    name: '',
    company: '',
    email: '',
    phone: '',
    category: 'Raw Materials',
    address: '',
  }));

  const loadDynamicBalances = useCallback(async () => {
    if (await supplierDues.reload()) onKhataUpdated?.();
  }, [onKhataUpdated]);
  useRead(loadDynamicBalances, suppliers);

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

  const openStatementModal = (s: Supplier) => {
    setSelectedSupplierForStatement(s);
    setStatementModalVisible(true);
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
        Alert.alert('Delete Supplier', `Delete ${supName}?${dueNote}`, [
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
        notes: paymentNotes.trim() || `Paid to supplier by ${paymentMode}`,
      });

      setPaymentModalVisible(false);
      setPaymentAmount('');
      setPaymentNotes('');
      await loadDynamicBalances();
      Alert.alert('Payment Saved', `₹${amtRupees.toFixed(2)} paid to ${selectedSupplierForPay.name}.`);
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not save this payment.');
    }
  };

  const dueOf = (supplier: Supplier) => liveBalances.get(supplier.id) || 0;
  const owingCount = suppliers.filter((supplier) => dueOf(supplier) > 0).length;
  const shown = arrangeContacts(suppliers, dueOf, view);
  const isShown = !isFirstLoad(status) && !isFailed(status);
  const renderSupplier = (supplier: Supplier) => {
    const suppliedItemsCount = products.filter((p) => p.supplierId === supplier.id).length;
    const payablePaise = dueOf(supplier);
    const payableRupees = payablePaise / 100;
    const hasPayable = payableRupees > 0;

    return (
      <Card key={supplier.id} style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={[s.avatarCircle, s.mr10]}>
            <Text style={s.avatarText}>{(supplier.name || 'S').slice(0, 1).toUpperCase()}</Text>
          </View>
          <View style={[s.fill, s.mr8]}>
            <Text asIs style={[styles.name, s.text]}>
              {supplier.name}
            </Text>
            <Text style={[styles.company, s.textMuted]} numberOfLines={1}>
              {supplier.company} • {supplier.category}
            </Text>
          </View>
          <View style={s.alignEnd}>
            <Text style={[styles.statLabel, s.textMuted]}>
              {payableRupees < 0 ? t.khata.advanceBalance('') : 'You owe'}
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
            accessibilityRole="button"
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
            accessibilityRole="button"
          >
            <IconifyIcon name="lucide:arrow-up-right" size={14} color={colors.onPrimary} />
            <Text style={[styles.actionBtnText, s.textOnPrimary]}>{hasPayable ? 'Pay Supplier' : '+ Payment'}</Text>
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
            accessibilityRole="button"
          >
            <Text style={[s.pillText, s.textPrimary]}>Edit</Text>
          </TouchableOpacity>
        </View>
      </Card>
    );
  };

  return (
    <View style={[styles.container, s.fillCanvas]}>
      <LongList
        scrollRef={tourScrollRef('khata.scroll')}
        items={isShown ? shown : []}
        keyOf={(supplier) => supplier.id}
        renderItem={renderSupplier}
        contentStyle={styles.scrollContent}
        header={
          <View style={styles.listHead}>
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
          </View>
        }
        sticky={
          isShown && suppliers.length > 0 ? (
            <ContactListTools
              view={view}
              onChange={setView}
              placeholder="Search name, company or phone..."
              dueLabel={`You Owe (${owingCount})`}
            />
          ) : undefined
        }
        empty={
          <LoadArea
            state={status}
            skeleton={<Skeleton avatar cards={Math.min(suppliers.length, 4)} />}
            onRetry={loadDynamicBalances}
          >
            {suppliers.length ? (
              <EmptyState
                icon="lucide:search"
                title="No Suppliers Found"
                description="Try another name or number, or show everyone."
                actionLabel="Show All"
                onAction={() => setView({ ...view, query: '', filter: 'all' })}
              />
            ) : (
              <EmptyState
                icon="lucide:truck"
                illustration="suppliers"
                title="No suppliers yet"
                description="Add the people you buy stock from, and keep track of what you owe them."
                actionLabel="+ Add Supplier"
                onAction={openAddModal}
              />
            )}
          </LoadArea>
        }
      />

      {/* Add / Edit Supplier Modal */}
      <Modal
        visible={modalVisible}
        title={editingId ? 'Edit Supplier' : 'Add New Supplier'}
        onClose={() => setModalVisible(false)}
      >
        <Input label="Contact Person *" value={name} {...field('name', setName)} placeholder="Example: Ramesh Kumar" />
        <Input
          label="Shop or Company Name"
          value={company}
          onChangeText={setCompany}
          placeholder="Example: ABC Textiles Ltd."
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
        <Input label="Address" value={address} onChangeText={setAddress} placeholder="Shop or godown address" />

        <Button
          title={editingId ? 'Save Changes' : 'Add Supplier'}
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
          label="Amount (₹) *"
          value={paymentAmount}
          {...field('amount', setPaymentAmount)}
          keyboardType="numeric"
          placeholder="1000.00"
        />

        <Text style={[styles.formLabel, s.text]}>Paid By</Text>
        <View style={styles.tierRow}>
          {(['BANK', 'UPI', 'CASH'] as const).map((m) => (
            <TouchableOpacity
              key={m}
              style={[styles.tierChip, paymentMode === m ? s.fillSelected : s.fillButton, s.border1]}
              onPress={() => setPaymentMode(m)}
              accessibilityRole="button"
              accessibilityState={{ selected: paymentMode === m }}
            >
              <Text style={[paymentMode === m ? s.textSelected : s.text, s.size12, s.weight700]}>
                {m === 'BANK' ? 'Bank' : m === 'UPI' ? 'UPI' : 'Cash'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Input
          label="Note"
          value={paymentNotes}
          onChangeText={setPaymentNotes}
          placeholder="Example: UTR or cheque number"
        />

        <Button title="Save Payment" variant="primary" style={s.mt14} onPress={handleRecordVendorPayment} />
      </Modal>

      {/* Vendor Chronological Statement / Ledger Modal */}
      <StatementModal
        kind="supplier"
        visible={statementModalVisible}
        contact={selectedSupplierForStatement}
        onClose={() => setStatementModalVisible(false)}
      />

      {/* Scan Review Staging Fullscreen Modal */}
      {scanResult && (
        <RNModal visible={reviewModalVisible} animationType="slide" onRequestClose={() => setReviewModalVisible(false)}>
          <ScanReviewScreen
            scanResult={scanResult}
            onClose={() => setReviewModalVisible(false)}
            onSaved={async () => {
              setReviewModalVisible(false);
              setScanResult(null);
              await refreshAfterSave([]);
              await loadDynamicBalances();
            }}
          />
        </RNModal>
      )}
    </View>
  );
};
