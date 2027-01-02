import { Modal } from '../../../components/ui/Modal';
import { View, TouchableOpacity } from 'react-native';
import { invoicesStyles as styles } from '../../../styles/screens/invoices';
import { Text } from '../../../components/ui/Text';
import { getBillGstin } from '../../../lib/taxEngine';
import { BillStatus } from './BillStatus';
import { HIT_SLOP } from '../../../styles/global';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { useAppStore } from '../../../lib/store';
import { useStyles } from '../../../styles/useStyles';
import { isSettled } from '../shared';
import type { BillActions } from '../hooks/useBillActions';

interface BillDetailsModalProps {
  billActions: BillActions;
}

/** One bill with everything that can be done with it */
export function BillDetailsModal({ billActions }: BillDetailsModalProps) {
  const { businessProfile, colors } = useAppStore('businessProfile', 'colors');
  const { s } = useStyles();
  const {
    isReceiptModalOpen,
    selectedInvoice,
    selectedIsTaxInvoice,
    setIsReceiptModalOpen,
    setSelectedInvoice,
    handlePrint,
    handleWhatsApp,
    handleShareText,
    setReturningBill,
    handleMarkAsPaid,
    handlePaidInCash,
    handleCancelBill,
    busy,
  } = billActions;

  return (
    <Modal
      visible={isReceiptModalOpen && !!selectedInvoice}
      title={`${selectedIsTaxInvoice ? 'Tax Invoice' : 'Bill'} #${selectedInvoice?.invoiceNumber || ''}`}
      onClose={() => {
        setIsReceiptModalOpen(false);
        setSelectedInvoice(null);
      }}
    >
      {selectedInvoice && (
        <View style={styles.modalBody}>
          {/* Store & Tax Header (Point-in-Time Snapshot under CGST Rule 46) */}
          <View style={[styles.receiptStoreBlock, s.lineBottom]}>
            <Text asIs style={[styles.receiptTradeName, s.text]}>
              {selectedInvoice.sellerTradeName || businessProfile.tradeName || 'OptiStore Retailing'}
            </Text>
            <Text asIs style={[styles.receiptMeta, s.textMuted]}>
              {selectedInvoice.sellerAddress || businessProfile.address || ''}
            </Text>
            {getBillGstin(selectedInvoice, businessProfile) ? (
              <Text style={[styles.receiptGstText, s.textPrimary]}>
                GSTIN: {getBillGstin(selectedInvoice, businessProfile)}
              </Text>
            ) : null}
          </View>

          {/* Bill Info Grid */}
          <View style={[styles.receiptGrid, s.fillInput, s.line]}>
            <View style={styles.gridCol}>
              <Text style={[styles.gridLabel, s.textMuted]}>BILL NUMBER</Text>
              <Text style={[styles.gridVal, s.text]}>#{selectedInvoice.invoiceNumber}</Text>
            </View>
            <View style={styles.gridCol}>
              <Text style={[styles.gridLabel, s.textMuted]}>DATE</Text>
              <Text style={[styles.gridVal, s.text]}>{selectedInvoice.date}</Text>
            </View>
            <View style={styles.gridCol}>
              <Text style={[styles.gridLabel, s.textMuted]}>CUSTOMER</Text>
              <Text asIs style={[styles.gridVal, s.text]} numberOfLines={1}>
                {selectedInvoice.customerName || 'Walk-in'}
              </Text>
            </View>
            <View style={styles.gridCol}>
              <Text style={[styles.gridLabel, s.textMuted]}>PAYMENT</Text>
              <View style={s.mt2}>
                <BillStatus bill={selectedInvoice} />
              </View>
            </View>
          </View>

          {/* Line Items Table */}
          <View style={styles.itemsTableSection}>
            <View style={[styles.tableHeaderRow, s.lineBottom]}>
              <Text style={[styles.thText, s.flex2, s.textMuted]}>ITEM</Text>
              <Text style={[styles.thText, s.fill, s.textCentre, s.textMuted]}>QTY</Text>
              <Text style={[styles.thText, s.fill, s.textRight, s.textMuted]}>RATE</Text>
              <Text style={[styles.thText, s.flex1_2, s.textRight, s.textMuted]}>TOTAL</Text>
            </View>

            {selectedInvoice.items.map((item, idx) => (
              <View key={idx} style={[styles.tableRow, s.lineBottom]}>
                <View style={s.flex2}>
                  <Text asIs style={[styles.tableItemName, s.text]} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={[styles.tableItemSku, s.textMuted]}>SKU: {item.sku || 'N/A'}</Text>
                </View>
                <Text style={[styles.tableItemQty, s.fill, s.text]}>
                  {item.quantity} {item.unit || 'pcs'}
                </Text>
                <Text style={[styles.tableItemRate, s.fill, s.textMuted]}>₹{item.price.toFixed(2)}</Text>
                <Text style={[styles.tableItemTotal, s.flex1_2, s.text]}>
                  ₹{(item.price * item.quantity).toFixed(2)}
                </Text>
              </View>
            ))}
          </View>

          {/* Financial Breakdown */}
          <View style={[styles.breakdownCard, s.fillInput, s.line]}>
            <View style={styles.breakdownRow}>
              <Text style={[styles.breakdownLabel, s.textMuted]}>Subtotal</Text>
              <Text style={[styles.breakdownVal, s.text]}>₹{selectedInvoice.subtotal.toFixed(2)}</Text>
            </View>

            {selectedInvoice.discount > 0 && (
              <View style={styles.breakdownRow}>
                <Text style={[styles.breakdownLabel, s.textDanger]}>Discount</Text>
                <Text style={[styles.breakdownVal, s.textDanger]}>-₹{selectedInvoice.discount.toFixed(2)}</Text>
              </View>
            )}

            {selectedIsTaxInvoice && (
              <View style={styles.breakdownRow}>
                <Text style={[styles.breakdownLabel, s.textMuted]}>GST</Text>
                <Text style={[styles.breakdownVal, s.text]}>₹{selectedInvoice.tax.toFixed(2)}</Text>
              </View>
            )}

            <View style={[styles.grandTotalRow, s.lineTop]}>
              <Text style={[styles.grandTotalLabel, s.text]}>TOTAL</Text>
              <Text style={[styles.grandTotalVal, s.text]}>₹{selectedInvoice.totalAmount.toFixed(2)}</Text>
            </View>

            <Text style={[styles.tenderMethodNote, s.textMuted]}>
              Paid by: <Text style={[s.weight700, s.text]}>{selectedInvoice.paymentMethod}</Text>
            </Text>
          </View>

          {/* Returns */}
          {selectedInvoice.creditNotes?.map((note) => (
            <View key={note.id} style={[styles.noteRow, s.lineBottom]}>
              <View style={s.fill}>
                <Text style={[styles.gridVal, s.text]}>Returned: ₹{note.totalAmount.toFixed(2)}</Text>
                <Text style={[styles.tableItemSku, s.textMuted]}>
                  {note.invoiceNumber} • {note.date} • {note.paymentMethod}
                </Text>
                <Text style={[styles.tableItemSku, s.textMuted]}>
                  {note.items.map((item) => `${item.name} (${item.quantity})`).join(', ')}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.miniActionBtn, s.fillButton]}
                onPress={() => handlePrint(note)}
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel={`Print return slip ${note.invoiceNumber}`}
              >
                <IconifyIcon name="lucide:printer" size={16} color={colors.text} />
              </TouchableOpacity>
            </View>
          ))}

          {/* Modal Actions */}
          <View style={styles.modalActionButtons}>
            {/* WhatsApp Share Button */}
            {!!selectedInvoice.customerPhone && selectedInvoice.status !== 'Cancelled' && (
              <TouchableOpacity
                style={[styles.modalBtn, s.fillWhatsapp]}
                activeOpacity={0.85}
                onPress={() => handleWhatsApp(selectedInvoice)}
                accessibilityRole="button"
              >
                <IconifyIcon name="lucide:message-circle" size={18} color={colors.success} />
                <Text style={[styles.modalBtnText, s.textOnWhatsapp]}>Share on WhatsApp</Text>
              </TouchableOpacity>
            )}

            {/* Thermal Print */}
            <TouchableOpacity
              style={[styles.modalBtn, s.fillButton, s.line, s.border1]}
              activeOpacity={0.85}
              onPress={() => handlePrint(selectedInvoice)}
              accessibilityRole="button"
            >
              <IconifyIcon name="lucide:printer" size={18} color={colors.text} />
              <Text style={[styles.modalBtnText, s.text]}>Send to Printer App</Text>
            </TouchableOpacity>

            {/* Share Text */}
            <TouchableOpacity
              style={[styles.modalBtn, s.fillButton, s.line, s.border1]}
              activeOpacity={0.85}
              onPress={() => handleShareText(selectedInvoice)}
              accessibilityRole="button"
            >
              <IconifyIcon name="lucide:share-2" size={18} color={colors.text} />
              <Text style={[styles.modalBtnText, s.text]}>Share Bill</Text>
            </TouchableOpacity>

            {isSettled(selectedInvoice) && (
              <TouchableOpacity
                style={[styles.modalBtn, s.fillButton, s.line, s.border1]}
                activeOpacity={0.85}
                onPress={() => {
                  setIsReceiptModalOpen(false);
                  setReturningBill(selectedInvoice);
                }}
                accessibilityRole="button"
              >
                <IconifyIcon name="lucide:arrow-down-left" size={18} color={colors.text} />
                <Text style={[styles.modalBtnText, s.text]}>Return Items</Text>
              </TouchableOpacity>
            )}

            {/* Mark Paid (if Pending) */}
            {selectedInvoice.status === 'Pending' && (
              <>
                <TouchableOpacity
                  style={[styles.modalBtn, s.fillSuccess]}
                  activeOpacity={0.85}
                  disabled={busy}
                  onPress={() => handleMarkAsPaid(selectedInvoice)}
                  accessibilityRole="button"
                >
                  <IconifyIcon name="lucide:check-circle" size={18} color={colors.onStatus} />
                  <Text style={[styles.modalBtnText, s.textOnStatus]}>Mark as Paid (UPI received)</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalBtn, s.fillButton, s.line, s.border1]}
                  activeOpacity={0.85}
                  disabled={busy}
                  onPress={() => handlePaidInCash(selectedInvoice)}
                  accessibilityRole="button"
                >
                  <IconifyIcon name="lucide:banknote" size={18} color={colors.text} />
                  <Text style={[styles.modalBtnText, s.text]}>Paid in Cash</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalBtn, s.fillButton, s.lineDanger, s.border1]}
                  activeOpacity={0.85}
                  disabled={busy}
                  onPress={() => handleCancelBill(selectedInvoice)}
                  accessibilityRole="button"
                >
                  <IconifyIcon name="lucide:x" size={18} color={colors.danger} />
                  <Text style={[styles.modalBtnText, s.textDanger]}>Cancel Bill</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      )}
    </Modal>
  );
}
