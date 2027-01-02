import { View, TouchableOpacity } from 'react-native';
import { Card } from '../../../components/ui/Card';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { billingStyles as styles } from '../../../styles/screens/billing';
import { useStyles } from '../../../styles/useStyles';

import type { Bill } from '../hooks/useBill';
import type { Checkout } from '../hooks/useCheckout';

interface CheckoutFooterProps {
  bill: Bill;
  checkout: Checkout;
}

/** Totals and the Charge button */
export function CheckoutFooter({ bill, checkout }: CheckoutFooterProps) {
  const { t } = useAppStore('t');
  const { s } = useStyles();
  const { taxableAmount, taxSplit, hasGst, totalItemsCount, totalAmount } = bill;
  const { handleOpenTenderSheet } = checkout;

  return (
    <Card>
      {/* Top Row: Taxable & GST Split */}
      {hasGst && (
        <View style={styles.footerTopRow}>
          <Text style={[styles.footerTaxText, s.textMuted]}>Without GST: ₹{taxableAmount.toFixed(2)}</Text>
          <Text style={[styles.footerDividerText, s.textFaint]}>|</Text>
          <Text style={[styles.footerTaxText, s.textMuted]}>GST: ₹{taxSplit.totalTax.toFixed(2)}</Text>
        </View>
      )}

      {/* Bottom Row: Net Payable & Primary Charge CTA */}
      <View style={styles.footerBottomRow}>
        <View style={styles.footerTotalsLeft}>
          <Text style={[styles.footerTotalQty, s.textMuted]}>
            {totalItemsCount} {totalItemsCount === 1 ? 'unit' : 'units'}
          </Text>
          <Text style={[styles.footerTotalAmount, s.text]} numberOfLines={1} adjustsFontSizeToFit>
            ₹{totalAmount.toFixed(2)}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.primaryChargeButton, s.fillPrimary]}
          onPress={handleOpenTenderSheet}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Text style={[styles.primaryChargeButtonText, s.textOnPrimary]}>{t.pos.chargeButton}</Text>
        </TouchableOpacity>
      </View>
    </Card>
  );
}
