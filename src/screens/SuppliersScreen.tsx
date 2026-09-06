import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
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

export const SuppliersScreen: React.FC = () => {
  const { suppliers, products, addSupplier, updateSupplier, deleteSupplier, colors, reloadFromDatabase } = useAppStore();

  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Scanner Staging State
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [reviewModalVisible, setReviewModalVisible] = useState(false);

  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState('Raw Materials');
  const [address, setAddress] = useState('');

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

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert('Validation Error', 'Supplier name is required.');
      return;
    }

    const payload = {
      name,
      company: company || name,
      email,
      phone,
      category,
      address,
      status: 'Active' as const,
    };

    if (editingId) {
      updateSupplier(editingId, payload);
    } else {
      addSupplier(payload);
    }

    setModalVisible(false);
  };

  const handleDelete = (id: string, supName: string) => {
    Alert.alert(
      'Delete Supplier',
      `Delete vendor ${supName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteSupplier(id) },
      ]
    );
  };

  const handleScanVendorSlip = async () => {
    const result = await scanAndParseDocument();
    if (result) {
      setScanResult(result);
      setReviewModalVisible(true);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Suppliers ({suppliers.length})</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              title="Scan Vendor Slip"
              icon={<IconifyIcon name="lucide:file-scan" size={15} color={colors.text} />}
              variant="outline"
              size="sm"
              onPress={handleScanVendorSlip}
            />
            <Button
              title="Add Supplier"
              icon={<IconifyIcon name="lucide:plus" size={15} color={colors.background === '#09090B' || colors.text === '#FAFAFA' ? '#09090B' : '#FFFFFF'} />}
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

            return (
              <Card key={s.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: colors.text }]}>{s.name}</Text>
                    <Text style={[styles.company, { color: colors.textSecondary }]}>{s.company}</Text>
                  </View>
                  <Badge label={s.category} variant="info" />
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
                    {suppliedItemsCount} linked products
                  </Text>
                  <View style={{ flexDirection: 'row' }}>
                    <TouchableOpacity onPress={() => openEditModal(s)}>
                      <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(s.id, s.name)} style={{ marginLeft: 14 }}>
                      <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 13 }}>Delete</Text>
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
});
