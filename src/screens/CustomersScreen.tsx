import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useAppStore, type Customer, type CustomerTier } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { IconifyIcon } from '../components/ui/IconifyIcon';

export const CustomersScreen: React.FC = () => {
  const { customers, addCustomer, updateCustomer, deleteCustomer, colors } = useAppStore();

  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [tier, setTier] = useState<CustomerTier>('Standard');
  const [gstin, setGstin] = useState('');
  const [stateCode, setStateCode] = useState('27');
  const [creditLimit, setCreditLimit] = useState('20000');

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

  const handleSave = () => {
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
      updateCustomer(editingId, payload);
    } else {
      addCustomer(payload);
    }

    setModalVisible(false);
  };

  const handleDelete = (id: string, custName: string) => {
    Alert.alert(
      'Delete Customer',
      `Delete customer profile ${custName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteCustomer(id) },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Customer CRM ({customers.length})</Text>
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
          customers.map((c) => (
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

              <View style={[styles.statsRow, { backgroundColor: colors.surfaceElevated }]}>
                <View>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Orders</Text>
                  <Text style={[styles.statVal, { color: colors.text }]}>{c.totalOrders}</Text>
                </View>
                <View>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total Spent</Text>
                  <Text style={[styles.statVal, { color: colors.primary }]}>₹{c.totalSpent.toFixed(0)}</Text>
                </View>
                <View>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Outstanding</Text>
                  <Text style={[styles.statVal, { color: (c.currentBalance || 0) > 0 ? colors.danger : colors.success }]}>
                    ₹{(c.currentBalance || 0).toFixed(0)}
                  </Text>
                </View>
              </View>

              <View style={[styles.cardFooter, { borderTopColor: colors.divider }]}>
                <Text style={[styles.gstText, { color: colors.textSecondary }]}>
                  GSTIN: {c.gstin || 'None'} • State Code: {c.stateCode || '27'}
                </Text>
                <View style={{ flexDirection: 'row' }}>
                  <TouchableOpacity onPress={() => openEditModal(c)}>
                    <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDelete(c.id, c.name)} style={{ marginLeft: 12 }}>
                    <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 13 }}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      <Modal
        visible={modalVisible}
        title={editingId ? 'Edit Customer Profile' : 'Add New Customer'}
        onClose={() => setModalVisible(false)}
      >
        <Input label="Customer / Business Name" value={name} onChangeText={setName} placeholder="Maharashtra Auto Spares" />
        <Input label="Phone Number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Input label="Email Address" value={email} onChangeText={setEmail} keyboardType="email-address" />
        <Input label="GSTIN (15 Digits)" value={gstin} onChangeText={setGstin} autoCapitalize="characters" />

        <Text style={[styles.formLabel, { color: colors.textSecondary }]}>Customer Tier Classification</Text>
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
              <Text style={{ color: tier === t.id ? '#FFF' : colors.text, fontSize: 11, fontWeight: '600' }}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Input
          label="Place of Supply (State Code)"
          value={stateCode}
          onChangeText={setStateCode}
          keyboardType="numeric"
          placeholder="27 (Maharashtra)"
        />

        <Input
          label="Credit Limit (₹)"
          value={creditLimit}
          onChangeText={setCreditLimit}
          keyboardType="numeric"
        />

        <Input label="Address" value={address} onChangeText={setAddress} multiline numberOfLines={2} />

        <Button title={editingId ? 'Save Profile' : 'Create Customer'} onPress={handleSave} style={{ marginTop: 12 }} />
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
  meta: {
    fontSize: 12,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 10,
    borderRadius: 12,
    marginVertical: 8,
  },
  statLabel: {
    fontSize: 11,
  },
  statVal: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 8,
    marginTop: 8,
  },
  gstText: {
    fontSize: 12,
  },
  formLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  tierRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  tierChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    marginRight: 4,
  },
});
