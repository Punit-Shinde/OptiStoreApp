import React, { useEffect, useMemo, useState } from 'react';
import { View, PanResponder } from 'react-native';
import { Tabs } from '../components/ui/Tabs';
import { useAppStore } from '../lib/store';
import { BillingScreen } from './BillingScreen';
import { InvoicesScreen } from './InvoicesScreen';
import { pOSStyles as styles } from '../styles/screens';
import { useStyles } from '../styles/useStyles';

export type POSSegment = 'billing' | 'invoices';

interface POSScreenProps {
  /** Opened from a Home button or an alert */
  startOn?: POSSegment;
  onStarted?: () => void;
  /** Height of the Charge bar, so the corner buttons can sit above it */
  onFooterHeight: (height: number) => void;
}

export const POSScreen: React.FC<POSScreenProps> = ({ startOn, onStarted, onFooterHeight }) => {
  const { invoices } = useAppStore();
  const { s } = useStyles();
  const [activeSegment, setActiveSegment] = useState<POSSegment>(startOn ?? 'billing');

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
            Math.abs(gestureState.dx) > 28 &&
            Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 2.2;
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
          { value: 'billing', label: 'Counter POS', icon: 'lucide:shopping-bag' },
          {
            value: 'invoices',
            label: 'Invoices History',
            icon: 'lucide:receipt',
            badge: totalInvoicesCount > 0 ? String(totalInvoicesCount) : undefined,
            badgeTone: pendingInvoicesCount > 0 ? 'danger' : undefined,
          },
        ]}
        value={activeSegment}
        onChange={setActiveSegment}
      />

      {/* Render Active Subpage Viewport */}
      <View style={s.fill}>
        {activeSegment === 'billing' ? (
          <BillingScreen onFooterHeight={onFooterHeight} />
        ) : (
          <InvoicesScreen onNewBill={() => setActiveSegment('billing')} />
        )}
      </View>
    </View>
  );
};
