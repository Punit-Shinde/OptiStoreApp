import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { View, PanResponder } from 'react-native';
import { Text } from '../components/ui/Text';
import { Tabs } from '../components/ui/Tabs';
import { useAppStore } from '../lib/store';
import { CustomersScreen } from './CustomersScreen';
import { SuppliersScreen } from './SuppliersScreen';
import { getDatabase } from '../lib/db';
import { getContactBalances } from '../lib/khataEngine';
import { khataStyles as styles } from '../styles/screens';
import { useStyles } from '../styles/useStyles';

export type KhataSegment = 'customers' | 'suppliers';

export const KhataScreen: React.FC = () => {
  const { colors, customers, suppliers, t } = useAppStore();
  const { s } = useStyles();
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
      style={[styles.container, s.fillCanvas]}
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
        <View style={[styles.aggregateCard, s.fillCard]}>
          <Text style={[styles.aggregateCardLabel, s.textMuted]}>{t.khata.toReceive}</Text>
          <Text style={[styles.aggregateCardVal, s.text]}>
            ₹{Math.round(totalReceivablesRupees).toLocaleString('en-IN')}
          </Text>
        </View>
        <View style={[styles.aggregateCard, s.fillCard]}>
          <Text style={[styles.aggregateCardLabel, s.textMuted]}>{t.khata.toPay}</Text>
          <Text style={[styles.aggregateCardVal, s.text]}>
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
