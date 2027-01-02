import { Modal } from '../../../components/ui/Modal';
import { View, TouchableOpacity } from 'react-native';
import { cashRegisterStyles as styles } from '../../../styles/screens/cashRegister';
import { Text, TextInput } from '../../../components/ui/Text';
import { formatPaise } from '../../../lib/utils';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { HIT_SLOP } from '../../../styles/global';
import { Button } from '../../../components/ui/Button';
import { useAppStore } from '../../../lib/store';
import { useStyles } from '../../../styles/useStyles';
import { initialDenominations } from '../shared';
import type { CashCount } from '../hooks/useCashCount';
import type { CashShift } from '../hooks/useCashShift';

interface CountCashModalProps {
  cashCount: CashCount;
  cashShift: CashShift;
}

/** Counts notes and coins against what should be there */
export function CountCashModal({ cashCount, cashShift }: CountCashModalProps) {
  const { t, colors } = useAppStore('t', 'colors');
  const { s } = useStyles();
  const {
    reconcileModalVisible,
    setReconcileModalVisible,
    totalCountedRupees,
    liveVariancePaise,
    totalCountedPaise,
    setDenomCounts,
    denomCounts,
    coinsRupees,
    handleReconcileShift,
  } = cashCount;
  const { expectedCashPaise } = cashShift;

  return (
    <Modal visible={reconcileModalVisible} title="Count Cash and Close" onClose={() => setReconcileModalVisible(false)}>
      <View>
        {/* Expected vs Counted Summary Banner */}
        <View style={[styles.reconcileSummaryBox, s.fillElevated, s.line]}>
          <View style={styles.summaryCol}>
            <Text style={[styles.summaryLabel, s.textMuted]}>{t.register.expectedCash.toUpperCase()}</Text>
            <Text style={[styles.summaryVal, s.text]}>{formatPaise(expectedCashPaise)}</Text>
          </View>
          <View style={[styles.summaryCol, s.alignEnd]}>
            <Text style={[styles.summaryLabel, s.textMuted]}>{t.register.actualCounted.toUpperCase()}</Text>
            <Text style={[styles.summaryVal, s.text, s.weight800]}>
              ₹{totalCountedRupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </Text>
          </View>
        </View>

        {/* Variance Visualizer Badge */}
        <View
          style={[
            styles.varianceBadge,
            liveVariancePaise === 0 ? s.noticeSuccess : liveVariancePaise < 0 ? s.noticeDanger : s.noticeWarning,
          ]}
        >
          <IconifyIcon
            name={
              liveVariancePaise === 0
                ? 'lucide:check-circle'
                : liveVariancePaise < 0
                  ? 'lucide:alert-triangle'
                  : 'lucide:sparkles'
            }
            size={18}
            color={liveVariancePaise === 0 ? colors.success : liveVariancePaise < 0 ? colors.danger : colors.warning}
          />
          <Text
            style={[
              styles.varianceText,
              liveVariancePaise === 0 ? s.textSuccess : liveVariancePaise < 0 ? s.textDanger : s.textWarning,
            ]}
          >
            {liveVariancePaise === 0
              ? 'The cash matches'
              : liveVariancePaise < 0
                ? t.register.differenceShort(`₹${(Math.abs(liveVariancePaise) / 100).toFixed(2)}`)
                : t.register.differenceSurplus(`₹${(liveVariancePaise / 100).toFixed(2)}`)}
          </Text>
        </View>

        {/* Denomination Rows Header */}
        <View style={[s.row, s.mt4, s.mb8]}>
          <Text style={[styles.denomSectionHeader, s.textMuted, s.fill, s.mt0, s.mb0]}>COUNT YOUR NOTES AND COINS</Text>
          {totalCountedPaise > 0 && (
            <TouchableOpacity
              hitSlop={HIT_SLOP}
              onPress={() => setDenomCounts(initialDenominations)}
              accessibilityRole="button"
            >
              <Text style={[s.size12, s.weight700, s.textPrimary]}>Clear</Text>
            </TouchableOpacity>
          )}
        </View>

        {([500, 200, 100, 50, 20, 10] as const).map((denom) => {
          const count = parseInt(denomCounts[denom], 10) || 0;
          const subtotal = count * denom;
          return (
            <View key={denom} style={[styles.denomRow, s.lineBottom]}>
              <View style={[styles.denomPill, s.fillElevated, s.line]}>
                <Text style={[styles.denomLabel, s.text]}>₹{denom}</Text>
              </View>
              <Text style={[styles.multiplySymbol, s.textMuted]}>×</Text>
              <TextInput
                style={[styles.denomInput, s.fillElevated, s.line, s.text]}
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor={colors.textTertiary}
                value={denomCounts[denom]}
                onChangeText={(txt) => {
                  const clean = txt.replace(/[^0-9]/g, '');
                  setDenomCounts((prev) => ({ ...prev, [denom]: clean }));
                }}
              />
              <Text style={[styles.equalsSymbol, s.textMuted]}>=</Text>
              <Text style={[styles.denomSubtotal, s.text]}>₹{subtotal.toLocaleString('en-IN')}</Text>
            </View>
          );
        })}

        {/* Loose Coins Row */}
        <View style={[styles.denomRow, s.lineBottom]}>
          <View style={[styles.denomPill, s.fillElevated, s.line]}>
            <Text style={[styles.denomLabel, s.text]}>Coins (₹)</Text>
          </View>
          <Text style={[styles.multiplySymbol, s.textMuted]}>loose</Text>
          <TextInput
            style={[styles.denomInput, s.fillElevated, s.line, s.text]}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.textTertiary}
            value={denomCounts.coins}
            onChangeText={(txt) => {
              const clean = txt.replace(/[^0-9.]/g, '');
              setDenomCounts((prev) => ({ ...prev, coins: clean }));
            }}
          />
          <Text style={[styles.equalsSymbol, s.textMuted]}>=</Text>
          <Text style={[styles.denomSubtotal, s.text]}>₹{coinsRupees.toFixed(2)}</Text>
        </View>

        <Button
          title={t.register.reconcileBtn}
          variant="primary"
          style={[s.mt20, s.mb16]}
          onPress={handleReconcileShift}
        />
      </View>
    </Modal>
  );
}
