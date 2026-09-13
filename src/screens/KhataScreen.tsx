import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, PanResponder, ScrollView } from 'react-native';
import { useAppStore } from '../lib/store';
import { CustomersScreen } from './CustomersScreen';
import { SuppliersScreen } from './SuppliersScreen';
import { IconifyIcon } from '../components/ui/IconifyIcon';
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
      {/* Top Segmented Control with Horizontal Scroll to prevent truncation */}
      <View style={[styles.segmentedContainer, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segmentedScroll}>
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
                Customers ({customers.length})
              </Text>
              {totalReceivablesRupees > 0 && (
                <View
                  style={[
                    styles.countBadge,
                    {
                      backgroundColor:
                        activeSegment === 'customers'
                          ? isDarkMode
                            ? 'rgba(0,0,0,0.18)'
                            : 'rgba(255,255,255,0.25)'
                          : colors.dangerLight,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.countBadgeText,
                      { color: activeSegment === 'customers' ? primaryActiveText : colors.danger },
                    ]}
                  >
                    ₹{Math.round(totalReceivablesRupees).toLocaleString('en-IN')}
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
                Suppliers ({suppliers.length})
              </Text>
              {totalPayablesRupees > 0 ? (
                <View
                  style={[
                    styles.countBadge,
                    {
                      backgroundColor:
                        activeSegment === 'suppliers'
                          ? isDarkMode
                            ? 'rgba(0,0,0,0.18)'
                            : 'rgba(255,255,255,0.25)'
                          : colors.warningLight,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.countBadgeText,
                      { color: activeSegment === 'suppliers' ? primaryActiveText : colors.warning },
                    ]}
                  >
                    Due: ₹{Math.round(totalPayablesRupees).toLocaleString('en-IN')}
                  </Text>
                </View>
              ) : null}
            </View>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Header Aggregate Cards */}
      <View style={styles.aggregateCardsRow}>
        <View style={[styles.aggregateCard, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <Text style={[styles.aggregateCardLabel, { color: colors.danger }]}>{t.khata.toReceive}</Text>
          <Text style={[styles.aggregateCardVal, { color: colors.text }]}>
            ₹{Math.round(totalReceivablesRupees).toLocaleString('en-IN')}
          </Text>
        </View>
        <View style={[styles.aggregateCard, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <Text style={[styles.aggregateCardLabel, { color: colors.warning }]}>{t.khata.toPay}</Text>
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
  segmentedContainer: {
    borderBottomWidth: 1,
    paddingVertical: 8,
  },
  segmentedScroll: {
    paddingHorizontal: 12,
    gap: 8,
    alignItems: 'center',
  },
  segmentBtn: {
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
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 10,
    marginLeft: 4,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '800',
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
    borderWidth: 1,
  },
  aggregateCardLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  aggregateCardVal: {
    fontSize: 15,
    fontWeight: '900',
    marginTop: 2,
  },
});
