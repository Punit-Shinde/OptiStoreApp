import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, PanResponder } from 'react-native';
import { useAppStore } from '../lib/store';
import { CustomersScreen } from './CustomersScreen';
import { SuppliersScreen } from './SuppliersScreen';
import { IconifyIcon } from '../components/ui/IconifyIcon';

export type KhataSegment = 'customers' | 'suppliers';

export const KhataScreen: React.FC = () => {
  const { colors, customers, suppliers } = useAppStore();
  const [activeSegment, setActiveSegment] = useState<KhataSegment>('customers');

  // Compute receivables & payables quick summaries
  const totalReceivables = customers.reduce((sum, c) => sum + (c.currentBalance || 0), 0);
  const totalSuppliersCount = suppliers.length;

  const isDarkMode = colors.background === '#09090B' || colors.text === '#FAFAFA';
  const primaryActiveText = isDarkMode ? '#09090B' : '#FFFFFF';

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
      {/* Top Segmented Control */}
      <View style={[styles.segmentedContainer, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[
            styles.segmentBtn,
            activeSegment === 'customers' && { backgroundColor: colors.primary },
          ]}
          activeOpacity={0.8}
          onPress={() => setActiveSegment('customers')}
        >
          <View style={styles.segmentContent}>
            <IconifyIcon
              name="lucide:users"
              size={15}
              color={activeSegment === 'customers' ? primaryActiveText : colors.textSecondary}
            />
            <Text
              style={[
                styles.segmentText,
                { color: activeSegment === 'customers' ? primaryActiveText : colors.text },
              ]}
            >
              Customers
            </Text>
            {totalReceivables > 0 && (
              <View
                style={[
                  styles.countBadge,
                  { backgroundColor: activeSegment === 'customers' ? (isDarkMode ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.25)') : colors.dangerLight },
                ]}
              >
                <Text
                  style={[
                    styles.countBadgeText,
                    { color: activeSegment === 'customers' ? primaryActiveText : colors.danger },
                  ]}
                >
                  ₹{Math.round(totalReceivables).toLocaleString('en-IN')}
                </Text>
              </View>
            )}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.segmentBtn,
            activeSegment === 'suppliers' && { backgroundColor: colors.primary },
          ]}
          activeOpacity={0.8}
          onPress={() => setActiveSegment('suppliers')}
        >
          <View style={styles.segmentContent}>
            <IconifyIcon
              name="lucide:truck"
              size={15}
              color={activeSegment === 'suppliers' ? primaryActiveText : colors.textSecondary}
            />
            <Text
              style={[
                styles.segmentText,
                { color: activeSegment === 'suppliers' ? primaryActiveText : colors.text },
              ]}
            >
              Suppliers
            </Text>
            <View
              style={[
                styles.countBadge,
                { backgroundColor: activeSegment === 'suppliers' ? (isDarkMode ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.25)') : colors.inputBg },
              ]}
            >
              <Text
                style={[
                  styles.countBadgeText,
                  { color: activeSegment === 'suppliers' ? primaryActiveText : colors.textSecondary },
                ]}
              >
                {totalSuppliersCount}
              </Text>
            </View>
          </View>
        </TouchableOpacity>
      </View>

      {/* Screen Viewport */}
      <View style={styles.viewport}>
        {activeSegment === 'customers' ? <CustomersScreen /> : <SuppliersScreen />}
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    borderBottomWidth: 1,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'transparent',
  },
  segmentContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  countBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 2,
  },
  countBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  viewport: {
    flex: 1,
  },
});
