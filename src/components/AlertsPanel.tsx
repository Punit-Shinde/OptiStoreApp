import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from './ui/Text';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore, type Invoice, type Product } from '../lib/store';
import { getDatabase } from '../lib/db';
import { executeSafeCloudBackup } from '../lib/backupEngine';
import { sendReorderRequest } from '../lib/messaging';
import type { BackupHealthResult } from '../lib/watchdog';
import { Button } from './ui/Button';
import { ActionPill } from './ui/ActionPill';
import { QtyStepper } from './ui/QtyStepper';
import { UndoNote } from './ui/UndoNote';
import { EmptyState } from './ui/EmptyState';
import { IconifyIcon } from './ui/IconifyIcon';
import { alertsPanelStyles as styles } from '../styles/screens/alertsPanel';
import { useStyles } from '../styles/useStyles';
import { typed, useFields } from '../stores/useFields';
import { useMutation } from '../stores/useMutation';

interface Props {
  backupHealth: BackupHealthResult;
  showBackup: boolean;
  lowStockItems: Product[];
  pendingInvoices: Invoice[];
  onBackupDone: () => void;
  onRemindLater: () => void;
  onDismissItem: (product: Product) => void;
  onUndoDismiss: (product: Product) => void;
  onOpenBill: (id: string) => void;
}

const PAGE = 20;

export const AlertsPanel: React.FC<Props> = ({
  backupHealth,
  showBackup,
  lowStockItems,
  pendingInvoices,
  onBackupDone,
  onRemindLater,
  onDismissItem,
  onUndoDismiss,
  onOpenBill,
}) => {
  const { colors, suppliers, businessProfile, adjustStock } = useAppStore(
    'colors',
    'suppliers',
    'businessProfile',
    'adjustStock',
  );
  const { s } = useStyles();
  const [
    { adjustingId, qty, hidden, itemsShown, billsShown },
    {
      adjustingId: setAdjustingId,
      qty: setQty,
      hidden: setHidden,
      itemsShown: setItemsShown,
      billsShown: setBillsShown,
    },
  ] = useFields(() => ({
    adjustingId: typed<string | null>(null),
    qty: '10',
    hidden: typed<Product | null>(null),
    itemsShown: PAGE,
    billsShown: PAGE,
  }));

  const { busy: backingUp, submit: submitBackup } = useMutation();
  const { busy: saving, submit: submitStock } = useMutation();

  const backupNow = () =>
    submitBackup(
      async () => {
        await executeSafeCloudBackup(await getDatabase());
        onBackupDone();
        Alert.alert('Backup saved', 'Your store data is now backed up to Google Drive.');
      },
      (err) => Alert.alert('Backup not done', err?.message || 'Please check your internet and try again.'),
    );

  const addStock = async (p: Product) => {
    const n = parseInt(qty, 10) || 0;
    if (n <= 0) return;
    await submitStock(
      async () => {
        await adjustStock(p.id, n);
        setAdjustingId(null);
      },
      () => Alert.alert('Stock not updated', 'Could not save the new stock. Please try again.'),
    );
  };

  const hide = (p: Product) => {
    setHidden(p);
    onDismissItem(p);
  };
  const undoNote = hidden ? (
    <UndoNote
      text={`${hidden.name} is hidden until its stock changes.`}
      onUndo={() => {
        onUndoDismiss(hidden);
        setHidden(null);
      }}
    />
  ) : null;

  if (!showBackup && !lowStockItems.length && !pendingInvoices.length) {
    return (
      <View style={styles.container}>
        {undoNote}
        <EmptyState
          icon="lucide:check-circle"
          illustration="alerts"
          title="Nothing to do"
          description="No low stock, no unpaid UPI bills, and your backup is up to date."
        />
      </View>
    );
  }

  const card = [styles.card, s.fillElevated];
  const showMore = (left: number, show: () => void) =>
    left > 0 && (
      <Button title={`Show ${Math.min(PAGE, left)} More (${left} left)`} variant="outline" size="sm" onPress={show} />
    );

  return (
    <View style={styles.container}>
      {undoNote}
      {showBackup && (
        <View style={card}>
          <View style={styles.titleRow}>
            <IconifyIcon name="lucide:alert-triangle" size={15} color={colors.danger} />
            <Text style={[styles.itemTitle, s.text]}>Time to back up</Text>
          </View>
          <Text style={[styles.itemSub, s.textMuted]}>
            {backupHealth.hoursElapsed === Infinity
              ? 'You have not made a backup yet.'
              : `Last backup was ${backupHealth.hoursElapsed} hours ago.`}
          </Text>
          <View style={styles.pills}>
            <ActionPill
              label={backingUp ? 'Backing up...' : 'Backup Now'}
              primary
              disabled={backingUp}
              onPress={backupNow}
            />
            <ActionPill label="Remind Tomorrow" onPress={onRemindLater} />
          </View>
        </View>
      )}

      {lowStockItems.length > 0 && (
        <Text style={[styles.heading, s.textMuted]}>Low stock ({lowStockItems.length})</Text>
      )}
      {lowStockItems.slice(0, itemsShown).map((p) => (
        <View key={p.id} style={card}>
          <View style={styles.titleRow}>
            <Text asIs style={[styles.itemTitle, s.text, s.fill]}>
              {p.name}
            </Text>
            <Text style={[styles.count, p.stockQuantity === 0 ? s.textDanger : s.textWarning]}>
              {p.stockQuantity === 0 ? 'Out of stock' : `${p.stockQuantity} ${p.unit || 'pcs'} left`}
            </Text>
          </View>
          <Text style={[styles.itemSub, s.textMuted]}>Alert when stock is: {p.reorderLevel}</Text>
          {adjustingId === p.id ? (
            <View style={s.mt12}>
              <QtyStepper value={qty} onChange={setQty} quickAdds={[10, 50]} />
              <View style={[styles.pills, s.mt0, s.justifyCenter]}>
                <ActionPill
                  label={`Add ${parseInt(qty, 10) || 0} to Stock`}
                  primary
                  disabled={saving || !parseInt(qty, 10)}
                  onPress={() => addStock(p)}
                />
                <ActionPill label="Cancel" onPress={() => setAdjustingId(null)} />
              </View>
            </View>
          ) : (
            <View style={styles.pills}>
              <ActionPill
                label="Order More"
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
              <ActionPill label="Hide" onPress={() => hide(p)} />
            </View>
          )}
        </View>
      ))}

      {showMore(lowStockItems.length - itemsShown, () => setItemsShown((n) => n + PAGE))}

      {pendingInvoices.length > 0 && (
        <Text style={[styles.heading, s.textMuted]}>UPI bills not marked paid ({pendingInvoices.length})</Text>
      )}
      {pendingInvoices.slice(0, billsShown).map((inv) => (
        <TouchableOpacity key={inv.id} style={card} onPress={() => onOpenBill(inv.id)} accessibilityRole="button">
          <View style={styles.titleRow}>
            <Text style={[styles.itemTitle, s.text, s.fill]}>{inv.invoiceNumber}</Text>
            <Text style={[styles.count, s.textWarning]}>₹{inv.totalAmount.toFixed(2)}</Text>
          </View>
          <Text style={[styles.itemSub, s.textMuted]}>
            {inv.customerName} • {inv.date}
          </Text>
        </TouchableOpacity>
      ))}
      {showMore(pendingInvoices.length - billsShown, () => setBillsShown((n) => n + PAGE))}
    </View>
  );
};
