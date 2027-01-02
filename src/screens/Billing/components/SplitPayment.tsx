import { View } from 'react-native';
import { Input } from '../../../components/ui/Input';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { billingStyles as styles } from '../../../styles/screens/billing';
import { useStyles } from '../../../styles/useStyles';

import type { Bill } from '../hooks/useBill';
import type { Checkout } from '../hooks/useCheckout';

interface SplitPaymentProps {
  bill: Bill;
  checkout: Checkout;
}

/** Amounts for a bill paid in more than one way */
export function SplitPayment({ bill, checkout }: SplitPaymentProps) {
  const { t, featureFlags } = useAppStore('t', 'featureFlags');
  const { s } = useStyles();
  const { totalPaise } = bill;
  const {
    tenderMode,
    cashSplit,
    setCashSplit,
    upiSplit,
    setUpiSplit,
    khataSplit,
    setKhataSplit,
    totalAllocatedPaise,
    remainingUnallocatedPaise,
  } = checkout;

  return (
    tenderMode === 'SPLIT' && (
      <View style={[styles.splitTenderBox, s.fillSurface, s.line]}>
        <Text style={[styles.splitTenderHeading, s.text]}>Enter each part</Text>

        <View style={styles.splitInputColumns}>
          <View>
            <Input
              label={`${t.pos.cashTendered} (₹)`}
              value={cashSplit}
              onChangeText={setCashSplit}
              keyboardType="numeric"
              placeholder="0.00"
            />
          </View>
          <View>
            <Input
              label={`${t.pos.upiTendered} (₹)`}
              value={upiSplit}
              onChangeText={setUpiSplit}
              keyboardType="numeric"
              placeholder="0.00"
            />
          </View>
          {featureFlags.enableKhataCRM && (
            <View>
              <Input
                label={`${t.pos.khataCredit} (₹)`}
                value={khataSplit}
                onChangeText={setKhataSplit}
                keyboardType="numeric"
                placeholder="0.00"
              />
            </View>
          )}
        </View>

        {/* Functional Semantic Balanced Indicator */}
        <View style={[styles.splitBalanceIndicator, s.lineTop]}>
          <Text style={[styles.splitBalanceText, s.textMuted]}>
            Added so far: ₹{(totalAllocatedPaise / 100).toFixed(2)} / ₹{(totalPaise / 100).toFixed(2)}
          </Text>
          {remainingUnallocatedPaise === 0 ? (
            <View style={[styles.balancedBadge, s.fillSuccess]}>
              <Text style={[styles.balancedBadgeText, s.textOnStatus]}>✓ Matches the total</Text>
            </View>
          ) : (
            <View style={[styles.unbalancedBadge, s.fillDanger]}>
              <Text style={[styles.unbalancedBadgeText, s.textOnStatus]}>
                Left: ₹{(remainingUnallocatedPaise / 100).toFixed(2)}
              </Text>
            </View>
          )}
        </View>
      </View>
    )
  );
}
