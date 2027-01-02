import React, { useEffect, useMemo } from 'react';
import { View, PanResponder } from 'react-native';
import { Tabs } from '../components/ui/Tabs';
import { useAppStore } from '../lib/store';
import { tourRef } from '../lib/tourTargets';
import { BillingScreen } from './Billing';
import { InvoicesScreen } from './Invoices';
import { pOSStyles as styles } from '../styles/screens/pos';
import { useStyles } from '../styles/useStyles';
import { typed, useFields } from '../stores/useFields';

export type POSSegment = 'billing' | 'invoices';

interface POSScreenProps {
  /** Opened from a Home button or an alert */
  startOn?: POSSegment;
  onStarted?: () => void;
  /** A past bill to open, from Home or an alert */
  openBillId?: string | null;
  onBillOpened?: () => void;
  /** Opens the new product form in Stock */
  onAddProduct: () => void;
}

export const POSScreen: React.FC<POSScreenProps> = ({ startOn, onStarted, openBillId, onBillOpened, onAddProduct }) => {
  const { invoices } = useAppStore('invoices');
  const { s } = useStyles();
  const [{ activeSegment }, { activeSegment: setActiveSegment }] = useFields(() => ({
    activeSegment: typed<POSSegment>(startOn ?? 'billing'),
  }));

  useEffect(() => {
    if (!startOn) return;
    setActiveSegment(startOn);
    onStarted?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for each request to open a tab
  }, [startOn]);

  // Counts for badges
  const totalInvoicesCount = invoices.length;
  const pendingInvoicesCount = invoices.filter((i) => i.status === 'Pending').length;

  // Swipe Left / Right to switch between Counter POS and Invoices History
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

          // 👉 SWIPE LEFT -> Invoices History
          if (gestureState.dx < 0 && activeSegment === 'billing') {
            setActiveSegment('invoices');
          }
          // 👈 SWIPE RIGHT -> Counter POS
          else if (gestureState.dx > 0 && activeSegment === 'invoices') {
            setActiveSegment('billing');
          }
        },
      }),
    [activeSegment, setActiveSegment],
  );

  // Shown inside the card at the top of each page
  const tabs = (
    <Tabs
      options={[
        { value: 'billing', label: 'New Bill', icon: 'lucide:shopping-bag' },
        {
          value: 'invoices',
          label: 'Past Bills',
          icon: 'lucide:receipt',
          badge: totalInvoicesCount > 0 ? String(totalInvoicesCount) : undefined,
          badgeTone: pendingInvoicesCount > 0 ? 'danger' : undefined,
          ref: tourRef('billing.past'),
        },
      ]}
      value={activeSegment}
      onChange={setActiveSegment}
    />
  );

  return (
    <View style={[styles.container, s.fillCanvas]} {...panResponder.panHandlers}>
      {/* Render Active Subpage Viewport */}
      <View style={s.fill}>
        {activeSegment === 'billing' ? (
          <BillingScreen tabs={tabs} onAddProduct={onAddProduct} />
        ) : (
          <InvoicesScreen
            tabs={tabs}
            onNewBill={() => setActiveSegment('billing')}
            openBillId={openBillId}
            onBillOpened={onBillOpened}
          />
        )}
      </View>
    </View>
  );
};
