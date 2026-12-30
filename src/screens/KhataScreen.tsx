import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { View, StyleSheet, PanResponder } from 'react-native';
import { Text } from '../components/ui/Text';
import { Tabs } from '../components/ui/Tabs';
import { useAppStore } from '../lib/store';
import { eyebrow } from '../styles/global';
import { CustomersScreen } from './CustomersScreen';
import { SuppliersScreen } from './SuppliersScreen';
import { getDatabase } from '../lib/db';
import { getContactBalances } from '../lib/khataEngine';

export type KhataSegment = 'customers' | 'suppliers';

export const KhataScreen: React.FC = () => {
  const { colors, customers, suppliers, t } = useAppStore();
  const [activeSegment, setActiveSegment] = useState<KhataSegment>('customers');

  // Live calculated balances from SQLite covering index
  const [totalReceivablesPaise, setTotalReceivablesPaise] = useState(0);
  const [totalPayablesPaise, setTotalPayablesPaise] = useState(0);

  const refreshLiveTotals = useCallback(async () => {
    try {
      const db = await getDatabase();
      const custBalances = await getContactBalances(db, 'CUSTOMER');
      const totalRec = custBalances.reduce((sum, c) => sum + Math.max(0, c.calculatedBalance), 0);
      setTotalReceivablesPaise(totalRec);

      const suppBalances = await getContactBalances(db, 'SUPPLIER');
      const totalPay = suppBalances.reduce((sum, s) => sum + Math.max(0, s.calculatedBalance), 0);
      setTotalPayablesPaise(totalPay);
    } catch (err) {
      console.warn('[KhataScreen] Failed to load live totals:', err);
    }
  }, []);

  useEffect(() => {
    refreshLiveTotals();
  }, [refreshLiveTotals, customers, suppliers]);

  const totalReceivablesRupees = totalReceivablesPaise / 100;
  const totalPayablesRupees = totalPayablesPaise / 100;

  // Swipe Left / Right to switch between Customers and Suppliers subpages
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: (_, gestureState) => {
          const isDominantHorizontal =
            Math.abs(gestureState.dx) > 28 &&
            Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 2.2;
          return isDominantHorizontal;
        },
        onPanResponderRelease: (_, gestureState) => {
          const isFast = Math.abs(gestureState.vx) > 0.3;
          const isLong = Math.abs(gestureState.dx) > 55;

          if (!isFast && !isLong) return;

          // 👉 SWIPE LEFT -> Suppliers
          if (gestureState.dx < 0 && activeSegment === 'customers') {
            setActiveSegment('suppliers');
          }
          // 👈 SWIPE RIGHT -> Customers
          else if (gestureState.dx > 0 && activeSegment === 'suppliers') {
            setActiveSegment('customers');
          }
        },
      }),
    [activeSegment]
  );

  return (
    <View
      style={[styles.container, { backgroundColor: colors.background }]}
      {...panResponder.panHandlers}
    >
      <Tabs
        bar
        options={[
          {
            value: 'customers',
            label: `Customers (${customers.length})`,
            icon: 'lucide:users',
            badge: totalReceivablesRupees > 0 ? `₹${Math.round(totalReceivablesRupees).toLocaleString('en-IN')}` : undefined,
            badgeTone: 'danger',
          },
          {
            value: 'suppliers',
            label: `Suppliers (${suppliers.length})`,
            icon: 'lucide:truck',
            badge: totalPayablesRupees > 0 ? `Due: ₹${Math.round(totalPayablesRupees).toLocaleString('en-IN')}` : undefined,
            badgeTone: 'warning',
          },
        ]}
        value={activeSegment}
        onChange={setActiveSegment}
      />

      {/* Header Aggregate Cards */}
      <View style={styles.aggregateCardsRow}>
        <View style={[styles.aggregateCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.aggregateCardLabel, { color: colors.textSecondary }]}>{t.khata.toReceive}</Text>
          <Text style={[styles.aggregateCardVal, { color: colors.text }]}>
            ₹{Math.round(totalReceivablesRupees).toLocaleString('en-IN')}
          </Text>
        </View>
        <View style={[styles.aggregateCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.aggregateCardLabel, { color: colors.textSecondary }]}>{t.khata.toPay}</Text>
          <Text style={[styles.aggregateCardVal, { color: colors.text }]}>
            ₹{Math.round(totalPayablesRupees).toLocaleString('en-IN')}
          </Text>
        </View>
      </View>

      {/* Screen Viewport */}
      <View style={styles.viewport}>
        {activeSegment === 'customers' ? (
          <CustomersScreen onKhataUpdated={refreshLiveTotals} />
        ) : (
          <SuppliersScreen onKhataUpdated={refreshLiveTotals} />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  viewport: {
    flex: 1,
  },
  aggregateCardsRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingTop: 8,
    gap: 8,
  },
  aggregateCard: {
    flex: 1,
    padding: 10,
    borderRadius: 12,
  },
  aggregateCardLabel: {
    ...eyebrow,
  },
  aggregateCardVal: {
    fontSize: 15,
    fontWeight: '900',
    marginTop: 2,
  },
});
