import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, PanResponder } from 'react-native';
import { useAppStore } from '../lib/store';
import { BillingScreen } from './BillingScreen';
import { InvoicesScreen } from './InvoicesScreen';
import { IconifyIcon } from '../components/ui/IconifyIcon';

export type POSSegment = 'billing' | 'invoices';

export const POSScreen: React.FC = () => {
  const { colors, invoices, themeMode } = useAppStore();
  const [activeSegment, setActiveSegment] = useState<POSSegment>('billing');

  const isDarkMode =
    colors.background === '#09090B' ||
    colors.text === '#FAFAFA' ||
    themeMode === 'dark';

  const primaryActiveText = isDarkMode ? '#09090B' : '#FFFFFF';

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
      style={[styles.container, { backgroundColor: colors.background }]}
      {...panResponder.panHandlers}
    >
      {/* Top Segmented Subpage Navigation Control */}
      <View
        style={[
          styles.segmentedContainer,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        {/* Subpage 1: Counter POS (New Bill) */}
        <TouchableOpacity
          style={[
            styles.segmentBtn,
            activeSegment === 'billing' && {
              backgroundColor: colors.primary,
            },
          ]}
          activeOpacity={0.8}
          onPress={() => setActiveSegment('billing')}
        >
          <View style={styles.segmentContent}>
            <IconifyIcon
              name="lucide:shopping-bag"
              size={16}
              color={activeSegment === 'billing' ? primaryActiveText : colors.textSecondary}
            />
            <Text
              style={[
                styles.segmentText,
                { color: activeSegment === 'billing' ? primaryActiveText : colors.text },
              ]}
            >
              Counter POS
            </Text>
          </View>
        </TouchableOpacity>

        {/* Subpage 2: Invoices History */}
        <TouchableOpacity
          style={[
            styles.segmentBtn,
            activeSegment === 'invoices' && {
              backgroundColor: colors.primary,
            },
          ]}
          activeOpacity={0.8}
          onPress={() => setActiveSegment('invoices')}
        >
          <View style={styles.segmentContent}>
            <IconifyIcon
              name="lucide:receipt"
              size={16}
              color={activeSegment === 'invoices' ? primaryActiveText : colors.textSecondary}
            />
            <Text
              style={[
                styles.segmentText,
                { color: activeSegment === 'invoices' ? primaryActiveText : colors.text },
              ]}
            >
              Invoices History
            </Text>
            {totalInvoicesCount > 0 && (
              <View
                style={[
                  styles.countBadge,
                  {
                    backgroundColor:
                      activeSegment === 'invoices'
                        ? isDarkMode
                          ? 'rgba(0,0,0,0.15)'
                          : 'rgba(255,255,255,0.25)'
                        : pendingInvoicesCount > 0
                        ? colors.dangerLight
                        : colors.inputBg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.countBadgeText,
                    {
                      color:
                        activeSegment === 'invoices'
                          ? primaryActiveText
                          : pendingInvoicesCount > 0
                          ? colors.danger
                          : colors.textSecondary,
                    },
                  ]}
                >
                  {totalInvoicesCount}
                </Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
      </View>

      {/* Render Active Subpage Viewport */}
      <View style={{ flex: 1 }}>
        {activeSegment === 'billing' ? (
          <BillingScreen />
        ) : (
          <InvoicesScreen onNewBill={() => setActiveSegment('billing')} />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  segmentedContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 12,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  segmentText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  countBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
});
