import { View, TouchableOpacity } from 'react-native';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { billingStyles as styles } from '../../../styles/screens/billing';
import { useStyles } from '../../../styles/useStyles';

import type { Bill } from '../hooks/useBill';
import type { Checkout } from '../hooks/useCheckout';

interface CheckoutFooterProps {
  bill: Bill;
  checkout: Checkout;
  onFooterHeight: (height: number) => void;
}

/** Totals and the Charge button */
export function CheckoutFooter({ bill, checkout, onFooterHeight }: CheckoutFooterProps) {
  const { businessProfile, t } = useAppStore();
  const { s } = useStyles();
  const { taxableAmount, taxSplit, totalItemsCount, totalAmount, cart } = bill;
  const { handleOpenTenderSheet } = checkout;

  return (
    <View
      onLayout={(e) => onFooterHeight(e.nativeEvent.layout.height)}
      style={[styles.footerContainer, s.fillSurface, s.lineTop]}
    >
      {/* Top Row: Taxable & GST Split */}
      <View style={styles.footerTopRow}>
        <Text style={[styles.footerTaxText, s.textMuted]}>Taxable: ₹{taxableAmount.toFixed(2)}</Text>
        <Text style={[styles.footerDividerText, s.textFaint]}>|</Text>
        <Text style={[styles.footerTaxText, s.textMuted]}>
          GST ({businessProfile.defaultGstRate || 18}%): ₹{taxSplit.totalTax.toFixed(2)}
        </Text>
      </View>

      {/* Bottom Row: Net Payable & Primary Charge CTA */}
      <View style={styles.footerBottomRow}>
        <View style={styles.footerTotalsLeft}>
          <Text style={[styles.footerTotalQty, s.textMuted]}>
            {totalItemsCount} {totalItemsCount === 1 ? 'unit' : 'units'}
          </Text>
          <Text style={[styles.footerTotalAmount, s.text]}>₹{totalAmount.toFixed(2)}</Text>
        </View>

        <TouchableOpacity
          style={[styles.primaryChargeButton, cart.length === 0 ? s.fillBorder : s.fillPrimary]}
          disabled={cart.length === 0}
          onPress={handleOpenTenderSheet}
          activeOpacity={0.85}
        >
          <Text style={[styles.primaryChargeButtonText, cart.length === 0 ? s.textMuted : s.textOnPrimary]}>
            {t.pos.chargeButton(`₹${totalAmount.toFixed(2)}`)}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
