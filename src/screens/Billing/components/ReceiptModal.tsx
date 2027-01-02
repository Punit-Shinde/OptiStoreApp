import { View, TouchableOpacity } from 'react-native';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Modal } from '../../../components/ui/Modal';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { getBillGstin, isTaxInvoice } from '../../../lib/taxEngine';
import { billingStyles as styles } from '../../../styles/screens/billing';
import { useStyles } from '../../../styles/useStyles';

import type { Receipt } from '../hooks/useReceipt';

interface ReceiptModalProps {
  receipt: Receipt;
}

/** The finished bill */
export function ReceiptModal({ receipt }: ReceiptModalProps) {
  const { businessProfile, colors } = useAppStore('businessProfile', 'colors');
  const { s } = useStyles();
  const { receiptVisible, setReceiptVisible, receiptInvoice, printStatus, handlePrintReceipt, handleShareReceipt } =
    receipt;
  const taxInvoice = receiptInvoice && isTaxInvoice(receiptInvoice, businessProfile);
  const gstin = receiptInvoice && getBillGstin(receiptInvoice, businessProfile);

  return (
    <Modal
      visible={receiptVisible}
      title={taxInvoice ? 'Tax Invoice Ready' : 'Bill Ready'}
      onClose={() => setReceiptVisible(false)}
    >
      {receiptInvoice && (
        <View style={styles.receiptModalContainer}>
          <View style={styles.receiptHeaderRow}>
            <View style={s.fill}>
              <Text asIs style={[styles.receiptTradeName, s.text]}>
                {receiptInvoice.sellerTradeName || businessProfile.tradeName || 'OptiStore Retailing'}
              </Text>
              <Text asIs style={[styles.receiptMetaText, s.textMuted]}>
                {receiptInvoice.sellerAddress || businessProfile.address || ''}
              </Text>
              {gstin ? <Text style={[styles.receiptMetaText, s.textMuted]}>GSTIN: {gstin}</Text> : null}
            </View>
            <View
              style={[
                styles.printStatusPill,
                printStatus === 'PRINTED' ? [s.softSuccess, s.lineSuccess] : [s.softWarning, s.lineWarning],
              ]}
            >
              <Text style={[styles.printStatusText, printStatus === 'PRINTED' ? s.textSuccess : s.textWarning]}>
                {printStatus === 'PRINTED' ? 'SENT' : 'NOT PRINTED'}
              </Text>
            </View>
          </View>

          <View style={[styles.receiptDivider, s.fillBorder]} />

          <Text style={[styles.receiptInvNumber, s.text]}>Bill #{receiptInvoice.invoiceNumber}</Text>
          <Text style={[styles.receiptMetaText, s.textMuted]}>Date: {receiptInvoice.date}</Text>
          <Text style={[styles.receiptMetaText, s.textMuted]}>Customer: {receiptInvoice.customerName}</Text>
          <Text style={[styles.receiptMetaText, s.textMuted]}>Payment: {receiptInvoice.paymentMethod}</Text>

          <View style={[styles.receiptDivider, s.fillBorder]} />

          {receiptInvoice.items.map((i) => (
            <View key={i.productId} style={styles.receiptItemRow}>
              <Text style={[styles.receiptItemTitle, s.text]}>
                {i.name} x{i.quantity}
              </Text>
              <Text style={[styles.receiptItemTotal, s.text]}>₹{i.total.toFixed(2)}</Text>
            </View>
          ))}

          <View style={[styles.receiptDivider, s.fillBorder]} />

          <View style={styles.receiptSummaryLine}>
            <Text style={s.textMuted}>
              {receiptInvoice.discount > 0
                ? `${taxInvoice ? 'Without GST' : 'Amount'} (after ₹${receiptInvoice.discount.toFixed(2)} discount):`
                : taxInvoice
                  ? 'Amount without GST:'
                  : 'Amount:'}
            </Text>
            <Text style={s.text}>₹{(receiptInvoice.subtotal - receiptInvoice.discount).toFixed(2)}</Text>
          </View>
          {taxInvoice && (
            <View style={styles.receiptSummaryLine}>
              <Text style={s.textMuted}>GST:</Text>
              <Text style={s.text}>₹{receiptInvoice.tax.toFixed(2)}</Text>
            </View>
          )}
          <View style={styles.receiptSummaryLine}>
            <Text style={[styles.receiptTotalLabel, s.text]}>Total:</Text>
            <Text style={[styles.receiptTotalVal, s.text]}>₹{receiptInvoice.totalAmount.toFixed(2)}</Text>
          </View>

          {/* Print & Share Actions */}
          <View style={styles.receiptActionsRow}>
            <TouchableOpacity
              style={[styles.ghostActionButton, s.row, s.line, s.justifyCenter, s.gap6]}
              onPress={handlePrintReceipt}
              accessibilityRole="button"
            >
              <IconifyIcon name="lucide:printer" size={15} color={colors.text} />
              <Text style={[styles.ghostActionText, s.text]}>Send to Printer App</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.solidActionButton, s.row, s.fillPrimary, s.justifyCenter, s.gap6]}
              onPress={handleShareReceipt}
              accessibilityRole="button"
            >
              <IconifyIcon name="lucide:share-2" size={15} color={colors.onPrimary} />
              <Text style={[styles.solidActionText, s.textOnPrimary]}>Share Bill</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </Modal>
  );
}
