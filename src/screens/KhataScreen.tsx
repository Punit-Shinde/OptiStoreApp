import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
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

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top Segmented Control */}
      <View style={[styles.segmentedContainer, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[
            styles.segmentBtn,
            activeSegment === 'customers' && {
              backgroundColor: colors.primary,
            },
          ]}
          activeOpacity={0.8}
          onPress={() => setActiveSegment('customers')}
        >
          <View style={styles.segmentContent}>
            <IconifyIcon
              name="lucide:users"
              size={16}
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
                  { backgroundColor: activeSegment === 'customers' ? (isDarkMode ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.25)') : colors.dangerLight },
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
            activeSegment === 'suppliers' && {
              backgroundColor: colors.primary,
            },
          ]}
          activeOpacity={0.8}
          onPress={() => setActiveSegment('suppliers')}
        >
          <View style={styles.segmentContent}>
            <IconifyIcon
              name="lucide:truck"
              size={16}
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
                { backgroundColor: activeSegment === 'suppliers' ? (isDarkMode ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.25)') : colors.inputBg },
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
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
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
    borderRadius: 8,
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
