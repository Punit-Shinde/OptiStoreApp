import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useAppStore, type Supplier } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { IconifyIcon } from '../components/ui/IconifyIcon';

export const SuppliersScreen: React.FC = () => {
  const { suppliers, products, addSupplier, updateSupplier, deleteSupplier, colors } = useAppStore();

  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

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

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Suppliers Directory ({suppliers.length})</Text>
          <Button title="+ Add Supplier" size="sm" onPress={openAddModal} />
        </View>

        {suppliers.length === 0 ? (
          <EmptyState
            title="No suppliers registered"
            description="Add vendor profiles to link inventory items to suppliers."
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
                    <IconifyIcon name="lucide:phone" size={13} color={colors.textSecondary} />
                    <Text style={[styles.metaText, { color: colors.textSecondary }]}>{s.phone || 'N/A'}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <IconifyIcon name="lucide:mail" size={13} color={colors.textSecondary} />
                    <Text style={[styles.metaText, { color: colors.textSecondary }]}>{s.email || 'N/A'}</Text>
                  </View>
                </View>

                <View style={[styles.cardFooter, { borderTopColor: colors.divider }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <IconifyIcon name="lucide:box" size={14} color={colors.primary} />
                    <Text style={[styles.suppliedText, { color: colors.primary }]}>
                      {suppliedItemsCount} Supplied Catalog SKUs
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row' }}>
                    <TouchableOpacity onPress={() => openEditModal(s)}>
                      <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(s.id, s.name)} style={{ marginLeft: 12 }}>
                      <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 13 }}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={modalVisible}
        title={editingId ? 'Edit Supplier Profile' : 'Add New Supplier'}
        onClose={() => setModalVisible(false)}
      >
        <Input label="Contact Name" value={name} onChangeText={setName} placeholder="John Doe" />
        <Input label="Company Name" value={company} onChangeText={setCompany} placeholder="National Polymer Mills" />
        <Input label="Category" value={category} onChangeText={setCategory} placeholder="Rexine & Fabrics" />
        <Input label="Phone Number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Input label="Email Address" value={email} onChangeText={setEmail} keyboardType="email-address" />
        <Input label="Billing Address" value={address} onChangeText={setAddress} multiline numberOfLines={2} />

        <Button title={editingId ? 'Save Profile' : 'Create Supplier'} onPress={handleSave} style={{ marginTop: 12 }} />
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
    paddingBottom: 80,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
  },
  card: {
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
  },
  company: {
    fontSize: 12,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 6,
  },
  metaText: {
    fontSize: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 8,
    marginTop: 8,
  },
  suppliedText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
