import React, { useMemo } from 'react';
import { View, PanResponder } from 'react-native';
import { Text } from '../components/ui/Text';
import { HeroCard } from '../components/ui/HeroCard';
import { Bone } from '../components/ui/Skeleton';
import { Tabs } from '../components/ui/Tabs';
import { useAppStore } from '../lib/store';
import { tourRef } from '../lib/tourTargets';
import { CustomersScreen } from './Customers';
import { SuppliersScreen } from './SuppliersScreen';
import { getDatabase } from '../lib/db';
import { getContactBalances } from '../lib/khataEngine';
import { khataStyles as styles } from '../styles/screens/khata';
import { useStyles } from '../styles/useStyles';
import { useStore } from 'zustand';
import { sessionResource } from '../stores/resource';
import { useRead } from '../stores/useResource';
import { typed, useFields } from '../stores/useFields';

export type KhataSegment = 'customers' | 'suppliers';

interface KhataTotals {
  receivablePaise: number;
  payablePaise: number;
}

const khataTotals = sessionResource<KhataTotals>();
const refreshLiveTotals = () =>
  khataTotals.run(async () => {
    const db = await getDatabase();
    const owed = (list: { calculatedBalance: number }[]) =>
      list.reduce((sum, contact) => sum + Math.max(0, contact.calculatedBalance), 0);
    return {
      receivablePaise: owed(await getContactBalances(db, 'CUSTOMER')),
      payablePaise: owed(await getContactBalances(db, 'SUPPLIER')),
    };
  });

export const KhataScreen: React.FC = () => {
  const { customers, suppliers, t } = useAppStore('customers', 'suppliers', 't');
  const { s } = useStyles();
  const [{ activeSegment }, { activeSegment: setActiveSegment }] = useFields(() => ({
    activeSegment: typed<KhataSegment>('customers'),
  }));

  const totals = useStore(khataTotals, (state) => state.data);
  useRead(refreshLiveTotals, customers, suppliers);

  const showTotal = (paise?: number) =>
    paise === undefined ? (
      <Bone />
    ) : (
      <Text style={s.homeValue}>₹{Math.round(paise / 100).toLocaleString('en-IN')}</Text>
    );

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
    [activeSegment, setActiveSegment],
  );

  // Scrolls with the list, so it is drawn inside each one
  const hero = (
    <HeroCard picture="customers" title={t.navigation.khata} subtitle={t.hero.khata}>
      <View ref={tourRef('khata.totals')} collapsable={false} style={[s.horizontal, s.gap8]}>
        <View style={s.fill}>
          <Text style={s.statTitle}>{t.khata.toReceive}</Text>
          {showTotal(totals?.receivablePaise)}
        </View>
        <View style={s.fill}>
          <Text style={s.statTitle}>{t.khata.toPay}</Text>
          {showTotal(totals?.payablePaise)}
        </View>
      </View>
      <Tabs
        ref={tourRef('khata.people')}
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
