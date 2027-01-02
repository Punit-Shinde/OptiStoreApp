import { View, TouchableOpacity } from 'react-native';
import { Button } from '../../../components/ui/Button';
import { type IconifyName, IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Modal } from '../../../components/ui/Modal';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { billingStyles as styles } from '../../../styles/screens/billing';
import { useStyles } from '../../../styles/useStyles';

import type { Bill } from '../hooks/useBill';
import type { Checkout } from '../hooks/useCheckout';
import { SplitPayment } from './SplitPayment';

interface PaymentModalProps {
  bill: Bill;
  checkout: Checkout;
}

/** Pick how the bill is paid */
export function PaymentModal({ bill, checkout }: PaymentModalProps) {
  const { t, featureFlags, colors } = useAppStore('t', 'featureFlags', 'colors');
  const { s } = useStyles();
  const { totalAmount } = bill;
  const { tenderSheetVisible, setTenderSheetVisible, tenderMode, setTenderMode, handleInitiateCheckout } = checkout;

  return (
    <Modal
      visible={tenderSheetVisible}
      title="How is the customer paying?"
      onClose={() => setTenderSheetVisible(false)}
    >
      <View style={styles.modalBody}>
        <Text style={[styles.tenderTotalAmountDisplay, s.text]}>Total: ₹{totalAmount.toFixed(2)}</Text>

        {/* Segmented Tender Mode Cards (2x2 with icons) */}
        <View style={styles.tenderModesRow}>
          {[
            { id: 'CASH' as const, label: t.pos.cashTendered, icon: 'lucide:banknote' as IconifyName },
            { id: 'UPI' as const, label: t.pos.upiTendered, icon: 'lucide:qr-code' as IconifyName },
            ...(featureFlags.enableKhataCRM
              ? [{ id: 'KHATA' as const, label: t.pos.khataCredit, icon: 'lucide:users' as IconifyName }]
              : []),
            { id: 'SPLIT' as const, label: 'Part by Part', icon: 'lucide:layers' as IconifyName },
          ].map((m) => {
            const isSelected = tenderMode === m.id;

            return (
              <TouchableOpacity
                key={m.id}
                style={[styles.tenderChip, isSelected ? s.fillSelected : [s.fillSurface, s.line]]}
                onPress={() => setTenderMode(m.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
              >
                <IconifyIcon name={m.icon} size={18} color={isSelected ? colors.primary : colors.textSecondary} />
                <Text style={[styles.tenderChipText, isSelected ? s.textSelected : s.text]}>{m.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Custom Split-Tender Numeric Inputs */}
        <SplitPayment bill={bill} checkout={checkout} />

        {/* Confirm Tender Action Button */}
        <Button title={`Finish Bill • ₹${totalAmount.toFixed(2)}`} size="lg" onPress={() => handleInitiateCheckout()} />
      </View>
    </Modal>
  );
}
