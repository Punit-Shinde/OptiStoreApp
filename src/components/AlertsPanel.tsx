import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from './ui/Text';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore, type Invoice, type Product } from '../lib/store';
import { getDatabase } from '../lib/db';
import { executeSafeCloudBackup } from '../lib/backupEngine';
import { sendReorderRequest } from '../lib/messaging';
import type { BackupHealthResult } from '../lib/watchdog';
import { ActionPill } from './ui/ActionPill';
import { QtyStepper } from './ui/QtyStepper';
import { IconifyIcon } from './ui/IconifyIcon';

interface Props {
  backupHealth: BackupHealthResult;
  showBackup: boolean;
  lowStockItems: Product[];
  pendingInvoices: Invoice[];
  onBackupDone: () => void;
  onRemindLater: () => void;
  onDismissItem: (product: Product) => void;
  onOpenInvoices: () => void;
}

export const AlertsPanel: React.FC<Props> = ({
  backupHealth,
  showBackup,
  lowStockItems,
  pendingInvoices,
  onBackupDone,
  onRemindLater,
  onDismissItem,
  onOpenInvoices,
}) => {
  const { colors, suppliers, businessProfile, adjustStock } = useAppStore();
  const [backingUp, setBackingUp] = useState(false);
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [qty, setQty] = useState('10');
  const [saving, setSaving] = useState(false);

  const backupNow = async () => {
    setBackingUp(true);
    try {
      await executeSafeCloudBackup(await getDatabase());
      onBackupDone();
      Alert.alert('Backup saved', 'Your store data is now backed up to Google Drive.');
    } catch (err: any) {
      Alert.alert('Backup not completed', err?.message || 'Please check your internet and try again.');
    } finally {
      setBackingUp(false);
    }
  };

  const addStock = async (p: Product) => {
    const n = parseInt(qty, 10) || 0;
    if (n <= 0 || saving) return;
    setSaving(true);
    try {
      await adjustStock(p.id, n);
      setAdjustingId(null);
    } catch {
      Alert.alert('Stock not updated', 'Could not save the new stock. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!showBackup && !lowStockItems.length && !pendingInvoices.length) {
    return (
      <View style={styles.empty}>
        <IconifyIcon name="lucide:check-circle" size={32} color={colors.success} />
        <Text style={[styles.itemTitle, { color: colors.text }]}>All caught up</Text>
        <Text style={[styles.itemSub, { color: colors.textSecondary }]}>No alerts need your attention.</Text>
      </View>
    );
  }

  const card = [styles.card, { backgroundColor: colors.surfaceElevated }];

  return (
    <View style={styles.container}>
      {showBackup && (
        <View style={card}>
          <View style={styles.titleRow}>
            <IconifyIcon name="lucide:alert-triangle" size={15} color={colors.danger} />
            <Text style={[styles.itemTitle, { color: colors.text }]}>Backup overdue</Text>
          </View>
          <Text style={[styles.itemSub, { color: colors.textSecondary }]}>
            {backupHealth.hoursElapsed === Infinity
              ? 'No backup recorded yet.'
              : `Last backup was ${backupHealth.hoursElapsed} hours ago.`}
          </Text>
          <View style={styles.pills}>
            <ActionPill label={backingUp ? 'Backing up...' : 'Backup Now'} primary disabled={backingUp} onPress={backupNow} />
            <ActionPill label="Remind Tomorrow" onPress={onRemindLater} />
          </View>
        </View>
      )}

      {lowStockItems.length > 0 && (
        <Text style={[styles.heading, { color: colors.textSecondary }]}>Low stock ({lowStockItems.length})</Text>
      )}
      {lowStockItems.map((p) => (
        <View key={p.id} style={card}>
          <View style={styles.titleRow}>
            <Text style={[styles.itemTitle, { color: colors.text, flex: 1 }]}>{p.name}</Text>
            <Text style={[styles.count, { color: p.stockQuantity === 0 ? colors.danger : colors.warning }]}>
              {p.stockQuantity === 0 ? 'Out of stock' : `${p.stockQuantity} ${p.unit || 'pcs'} left`}
            </Text>
          </View>
          <Text style={[styles.itemSub, { color: colors.textSecondary }]}>Reorder level: {p.reorderLevel}</Text>
          {adjustingId === p.id ? (
            <View style={{ marginTop: 12 }}>
              <QtyStepper value={qty} onChange={setQty} quickAdds={[10, 50]} />
              <View style={[styles.pills, { marginTop: 0, justifyContent: 'center' }]}>
                <ActionPill label={`Add ${parseInt(qty, 10) || 0} to Stock`} primary disabled={saving || !parseInt(qty, 10)} onPress={() => addStock(p)} />
                <ActionPill label="Cancel" onPress={() => setAdjustingId(null)} />
              </View>
            </View>
          ) : (
            <View style={styles.pills}>
              <ActionPill
                label="Reorder"
                primary
                onPress={() =>
                  sendReorderRequest({
                    productName: p.name,
                    sku: p.sku,
                    tradeName: businessProfile.tradeName || 'Store Counter',
                    supplier: suppliers.find((s) => s.id === p.supplierId),
                  })
                }
              />
              <ActionPill
                label="Add Stock"
                onPress={() => {
                  setQty('10');
                  setAdjustingId(p.id);
                }}
              />
              <ActionPill label="Dismiss" onPress={() => onDismissItem(p)} />
            </View>
          )}
        </View>
      ))}

      {pendingInvoices.length > 0 && (
        <Text style={[styles.heading, { color: colors.textSecondary }]}>Pending invoices ({pendingInvoices.length})</Text>
      )}
      {pendingInvoices.map((inv) => (
        <TouchableOpacity key={inv.id} style={card} onPress={onOpenInvoices}>
          <View style={styles.titleRow}>
            <Text style={[styles.itemTitle, { color: colors.text, flex: 1 }]}>{inv.invoiceNumber}</Text>
            <Text style={[styles.count, { color: colors.warning }]}>₹{inv.totalAmount.toFixed(2)}</Text>
          </View>
          <Text style={[styles.itemSub, { color: colors.textSecondary }]}>
            {inv.customerName} • {inv.date}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: 10 },
  empty: { alignItems: 'center', padding: 24, gap: 6 },
  card: { borderRadius: 14, padding: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemTitle: { fontSize: 14, fontWeight: '700' },
  itemSub: { fontSize: 12, marginTop: 3 },
  count: { fontSize: 13, fontWeight: '700' },
  heading: { fontSize: 12, fontWeight: '700', marginTop: 6 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
});
