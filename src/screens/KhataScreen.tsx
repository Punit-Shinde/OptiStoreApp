import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { View, PanResponder } from 'react-native';
import { Text } from '../components/ui/Text';
import { HeroCard } from '../components/ui/HeroCard';
import { Bone } from '../components/ui/Skeleton';
import { Tabs } from '../components/ui/Tabs';
import { useAppStore } from '../lib/store';
import { CustomersScreen } from './CustomersScreen';
import { SuppliersScreen } from './SuppliersScreen';
import { getDatabase } from '../lib/db';
import { getContactBalances } from '../lib/khataEngine';
import { khataStyles as styles } from '../styles/screens/khata';
import { useStyles } from '../styles/useStyles';

export type KhataSegment = 'customers' | 'suppliers';

export const KhataScreen: React.FC = () => {
  const { customers, suppliers, t } = useAppStore();
  const { s } = useStyles();
  const [activeSegment, setActiveSegment] = useState<KhataSegment>('customers');

  // Live calculated balances from SQLite covering index
  const [totalReceivablesPaise, setTotalReceivablesPaise] = useState<number | null>(null);
  const [totalPayablesPaise, setTotalPayablesPaise] = useState<number | null>(null);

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

  const showTotal = (paise: number | null) =>
    paise === null ? <Bone /> : <Text style={s.homeValue}>₹{Math.round(paise / 100).toLocaleString('en-IN')}</Text>;

  // Swipe Left / Right to switch between Customers and Suppliers subpages
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: (_, gestureState) => {
          const isDominantHorizontal =
            Math.abs(gestureState.dx) > 28 && Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 2.2;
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
    [activeSegment],
  );

  // Scrolls with the list, so it is drawn inside each one
  const hero = (
    <HeroCard picture="customers" title={t.navigation.khata} subtitle={t.hero.khata}>
      <View style={[s.horizontal, s.gap8]}>
        <View style={s.fill}>
          <Text style={s.statTitle}>{t.khata.toReceive}</Text>
          {showTotal(totalReceivablesPaise)}
        </View>
        <View style={s.fill}>
          <Text style={s.statTitle}>{t.khata.toPay}</Text>
          {showTotal(totalPayablesPaise)}
        </View>
      </View>
      <Tabs
        options={[
          { value: 'customers', label: `Customers (${customers.length})`, icon: 'lucide:users' },
          { value: 'suppliers', label: `Suppliers (${suppliers.length})`, icon: 'lucide:truck' },
        ]}
        value={activeSegment}
        onChange={setActiveSegment}
      />
    </HeroCard>
  );

  return (
    <View style={[styles.container, s.fillCanvas]} {...panResponder.panHandlers}>
      {/* Screen Viewport */}
      <View style={styles.viewport}>
        {activeSegment === 'customers' ? (
          <CustomersScreen hero={hero} onKhataUpdated={refreshLiveTotals} />
        ) : (
          <SuppliersScreen hero={hero} onKhataUpdated={refreshLiveTotals} />
        )}
      </View>
    </View>
  );
};
