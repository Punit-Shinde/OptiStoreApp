import React, { useState, useMemo } from 'react';
import { View, ScrollView, TouchableOpacity, Share } from 'react-native';
import { Text, TextInput } from '../components/ui/Text';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore, type Invoice } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { ReturnItemsModal } from '../components/ReturnItemsModal';
import { EmptyState } from '../components/ui/EmptyState';
import { HeroCard } from '../components/ui/HeroCard';
import { IconifyIcon, type IconifyName } from '../components/ui/IconifyIcon';
import { HIT_SLOP } from '../styles/global';
import { sendInvoiceWhatsApp } from '../lib/messaging';
import { localDateString } from '../lib/utils';
import { generateReceiptText, executePrintOrSpool } from '../lib/printerEngine';
import { useStyles } from '../styles/useStyles';
import { invoicesStyles as styles } from '../styles/screens/invoices';

export interface InvoicesScreenProps {
  /** Counter / invoices switch, shown in the top card */
  tabs?: React.ReactNode;
  onNewBill?: () => void;
}

export type InvoiceFilter = 'ALL' | 'PAID' | 'PENDING' | 'TODAY';

const isSettled = (inv: Invoice) => inv.status === 'Paid' || inv.status === 'Partially Returned';
// Udhar bills are settled in Khata, not one by one, so they stay listed as given on credit
const isUnpaid = (inv: Invoice) => inv.status === 'Pending' || (isSettled(inv) && !!inv.khataAmount);
const isPaid = (inv: Invoice) => isSettled(inv) && !inv.khataAmount;

export const InvoicesScreen: React.FC<InvoicesScreenProps> = ({ tabs, onNewBill }) => {
  const { invoices, updateInvoiceStatus, businessProfile, printerConfig, colors, t, reloadFromDatabase } =
    useAppStore();
  const { s } = useStyles();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<InvoiceFilter>('ALL');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [returningBill, setReturningBill] = useState<Invoice | null>(null);

  // Today's date string matching standard YYYY-MM-DD format
  const todayStr = useMemo(() => localDateString(), []);

  // Summary Metrics
  const totalCount = invoices.length;
  const totalRevenue = invoices
    .filter((inv) => inv.status !== 'Cancelled')
    .reduce((sum, inv) => sum + (inv.totalAmount || 0) - (inv.refundedAmount || 0), 0);

  const pendingInvoices = invoices.filter(isUnpaid);
  const pendingAmount = pendingInvoices.reduce(
    (sum, inv) => sum + (inv.status === 'Pending' ? inv.totalAmount : inv.khataAmount || 0),
    0,
  );

  const paidCount = invoices.filter(isPaid).length;
  const pendingCount = pendingInvoices.length;
  const todayCount = invoices.filter((inv) => (inv.date || '').startsWith(todayStr)).length;

  // Filtered & Searched Invoices (Sorted newest first)
  const filteredInvoices = useMemo(() => {
    return [...invoices]
      .sort((a, b) => {
        const timeA = new Date(a.date).getTime() || 0;
        const timeB = new Date(b.date).getTime() || 0;
        return timeB - timeA;
      })
      .filter((inv) => {
        // Status filter
        if (statusFilter === 'PAID' && !isPaid(inv)) return false;
        if (statusFilter === 'PENDING' && !isUnpaid(inv)) return false;
        if (statusFilter === 'TODAY' && !(inv.date || '').startsWith(todayStr)) return false;

        // Search filter
        if (!searchQuery.trim()) return true;
        const query = searchQuery.toLowerCase().trim();
        return (
          inv.invoiceNumber.toLowerCase().includes(query) ||
          (inv.customerName || '').toLowerCase().includes(query) ||
          (inv.customerPhone || '').includes(query)
        );
      });
  }, [invoices, statusFilter, searchQuery, todayStr]);

  // Handle Mark As Paid
  const handleMarkAsPaid = async (inv: Invoice) => {
    try {
      await updateInvoiceStatus(inv.id, 'Paid');
      await reloadFromDatabase();
      if (selectedInvoice && selectedInvoice.id === inv.id) {
        setSelectedInvoice({ ...selectedInvoice, status: 'Paid' });
      }
      Alert.alert('Payment Recorded', `Invoice #${inv.invoiceNumber} has been marked as PAID.`);
    } catch (err: any) {
      console.error('[InvoicesScreen] Mark paid error:', err);
      Alert.alert('Update Failed', err?.message || 'Could not update invoice status.');
    }
  };

  // Handle Share Plain Text Receipt
  const handleShareText = async (inv: Invoice) => {
    try {
      const itemsText = inv.items
        .map((item) => `${item.name} x${item.quantity}: ₹${(item.price * item.quantity).toFixed(2)}`)
        .join('\n');

      const message =
        `TAX INVOICE: #${inv.invoiceNumber}\n` +
        `Date: ${inv.date}\n` +
        `Customer: ${inv.customerName || 'Walk-in'}\n` +
        `------------------------\n` +
        `${itemsText}\n` +
        `------------------------\n` +
        `Subtotal: ₹${inv.subtotal.toFixed(2)}\n` +
        (inv.discount > 0 ? `Discount: -₹${inv.discount.toFixed(2)}\n` : '') +
        `Tax: ₹${inv.tax.toFixed(2)}\n` +
        `TOTAL: ₹${inv.totalAmount.toFixed(2)} (${inv.paymentMethod})\n` +
        (inv.refundedAmount ? `Refunded: ₹${inv.refundedAmount.toFixed(2)}\n` : '') +
        `Status: ${inv.status.toUpperCase()}\n\n` +
        `${inv.sellerTradeName || businessProfile.tradeName || 'OptiStore'}`;

      await Share.share({
        message,
        title: `Invoice #${inv.invoiceNumber}`,
      });
    } catch (err: any) {
      console.error('[InvoicesScreen] Share text failed:', err);
    }
  };

  // Handle Dynamic Thermal Print Dispatch
  const handlePrint = async (inv: Invoice) => {
    const text = generateReceiptText(inv, businessProfile, printerConfig);
    await executePrintOrSpool(text, printerConfig);
  };

  // Handle WhatsApp Receipt
  const handleWhatsApp = async (inv: Invoice) => {
    if (!inv.customerPhone) {
      Alert.alert(
        'Phone Number Required',
        'This invoice has no customer phone number. Please view receipt to copy or share text.',
      );
      return;
    }

    await sendInvoiceWhatsApp({
      customerName: inv.customerName || 'Valued Customer',
      phone: inv.customerPhone,
      invoiceNumber: inv.invoiceNumber,
      date: inv.date,
      totalAmount: inv.totalAmount,
      tradeName: businessProfile.tradeName || 'OptiStore Counter',
      paymentMethod: inv.paymentMethod,
      items: inv.items.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        price: i.price,
      })),
      upiId: businessProfile.upiId,
    });
  };

  // Status Badge Helper
  const getStatusBadge = ({ status, khataAmount }: Invoice) => {
    if (status === 'Paid' && khataAmount) return <Badge label="UDHAR" variant="warning" />;
    switch (status) {
      case 'Paid':
        return <Badge label="PAID" variant="success" />;
      case 'Pending':
        return <Badge label="PENDING" variant="warning" />;
      case 'Cancelled':
      case 'Returned':
        return <Badge label={status.toUpperCase()} variant="danger" />;
      case 'Partially Returned':
        return <Badge label="PARTIAL RETURN" variant="neutral" />;
      default:
        return <Badge label={status} variant="neutral" />;
    }
  };

  const getModeIcon = (mode: string): IconifyName => {
    const m = mode.toLowerCase();
    if (m.includes('upi')) return 'lucide:qr-code';
    if (m.includes('cash')) return 'lucide:banknote';
    if (m.includes('split')) return 'lucide:layers';
    return 'lucide:users';
  };

  return (
    <View style={[styles.container, s.fillCanvas]}>
      <ScrollView stickyHeaderIndices={[1]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View>
          <View style={styles.heroWrap}>
            <HeroCard picture="invoices" title={t.hero.bills} subtitle={t.hero.billsNote}>
              {tabs}
            </HeroCard>
          </View>
          {/* 1. Quick Stats Summary Strip (2-up for scannability) */}
          <View style={styles.metricsRow}>
            <Card style={[styles.metricCard, s.fillSurface]}>
              <View style={[s.row, s.gap6]}>
                <IconifyIcon name="lucide:receipt" size={14} color={colors.primary} />
                <Text style={[styles.metricLabel, s.textMuted]}>BILLED REVENUE</Text>
              </View>
              <Text style={[styles.metricVal, s.text]}>₹{Math.round(totalRevenue).toLocaleString('en-IN')}</Text>
              <Text style={[styles.metricSub, s.textSuccess]}>
                {totalCount} {totalCount === 1 ? 'bill' : 'bills'} • {paidCount} settled
              </Text>
            </Card>

            <Card style={[styles.metricCard, s.fillSurface]}>
              <View style={[s.row, s.gap6]}>
                <IconifyIcon
                  name="lucide:clock"
                  size={14}
                  color={pendingAmount > 0 ? colors.danger : colors.textSecondary}
                />
                <Text style={[styles.metricLabel, s.textMuted]}>PENDING / KHATA</Text>
              </View>
              <Text style={[styles.metricVal, pendingAmount > 0 ? s.textDanger : s.textMuted]}>
                ₹{Math.round(pendingAmount).toLocaleString('en-IN')}
              </Text>
              <Text style={[styles.metricSub, pendingCount > 0 ? s.textDanger : s.textMuted]}>
                {pendingCount} unpaid {pendingCount === 1 ? 'bill' : 'bills'}
              </Text>
            </Card>
          </View>
        </View>

        {/* 2. Search & Filter Bar. Stays in view while the list scrolls. */}
        <View style={[styles.filterBar, s.fillCanvas]}>
          {/* Search Input Box */}
          <View style={[styles.searchBox, s.fillCard, s.lineInput]}>
            <IconifyIcon name="lucide:search" size={16} color={colors.textSecondary} />
            <TextInput
              placeholder="Search invoice #, customer name, phone..."
              placeholderTextColor={colors.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={[styles.searchInput, s.text]}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <IconifyIcon name="lucide:x" size={16} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          {/* Filter Pills Scroll */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsScroll}>
            <TouchableOpacity
              style={[styles.pillBtn, statusFilter === 'ALL' && s.fillSelected]}
              onPress={() => setStatusFilter('ALL')}
              activeOpacity={0.8}
            >
              <Text style={[styles.pillText, statusFilter === 'ALL' ? s.textSelected : s.text]}>
                All Bills ({totalCount})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.pillBtn, statusFilter === 'TODAY' && s.fillSelected]}
              onPress={() => setStatusFilter('TODAY')}
              activeOpacity={0.8}
            >
              <Text style={[styles.pillText, statusFilter === 'TODAY' ? s.textSelected : s.text]}>
                Today ({todayCount})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.pillBtn, statusFilter === 'PAID' && s.noticeSuccess]}
              onPress={() => setStatusFilter('PAID')}
              activeOpacity={0.8}
            >
              <Text style={[styles.pillText, statusFilter === 'PAID' ? s.textSuccess : s.text]}>
                Paid ({paidCount})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.pillBtn, statusFilter === 'PENDING' && s.noticeDanger]}
              onPress={() => setStatusFilter('PENDING')}
              activeOpacity={0.8}
            >
              <Text style={[styles.pillText, statusFilter === 'PENDING' ? s.textDanger : s.text]}>
                Pending / Khata ({pendingCount})
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* 3. Invoices List Feed */}
        <View style={styles.listContent}>
          {filteredInvoices.length === 0 ? (
            <EmptyState
              icon="lucide:receipt"
              illustration="invoices"
              title={searchQuery || invoices.length ? 'No Matching Invoices' : 'No Invoices Yet'}
              description={
                searchQuery
                  ? 'Try searching with a different invoice number or customer name.'
                  : invoices.length
                    ? 'No bills in this list. Choose All Bills to see the rest.'
                    : 'All completed sales counter bills will be tracked here in real time.'
              }
              actionLabel={searchQuery ? undefined : '+ New Sale (POS)'}
              onAction={searchQuery ? undefined : onNewBill}
            />
          ) : (
            filteredInvoices.map((inv) => {
              const itemCount = inv.items.reduce((sum, item) => sum + item.quantity, 0);
              const itemsSummary = inv.items.map((i) => `${i.name} (${i.quantity})`).join(', ');

              return (
                <Card key={inv.id} style={[styles.invoiceCard, s.fillSurface]}>
                  {/* Top Row: Invoice # + Status Badge */}
                  <View style={styles.cardTopRow}>
                    <View style={styles.invNumberCluster}>
                      <IconifyIcon name="lucide:receipt" size={18} color={colors.textSecondary} />
                      <Text style={[styles.invoiceNumText, s.text]}>#{inv.invoiceNumber}</Text>
                      {inv.channel && (
                        <Badge
                          label={inv.channel.toUpperCase()}
                          variant={inv.channel === 'wholesale' ? 'primary' : 'neutral'}
                          style={s.ml4}
                        />
                      )}
                    </View>

                    {getStatusBadge(inv)}
                  </View>

                  {/* Middle Row: Customer info, Date & Payment Mode */}
                  <View style={styles.cardMidRow}>
                    <View style={styles.customerCluster}>
                      <IconifyIcon name="lucide:user" size={14} color={colors.textSecondary} />
                      <Text style={[styles.customerName, s.text]} numberOfLines={1}>
                        {inv.customerName || 'Walk-in Retail Customer'}
                      </Text>
                      {!!inv.customerPhone && (
                        <Text style={[styles.customerPhone, s.textMuted]}>• {inv.customerPhone}</Text>
                      )}
                    </View>

                    <Text style={[styles.invoiceDate, s.textMuted]}>{inv.date}</Text>
                  </View>

                  {/* Items preview preview snippet */}
                  <Text style={[styles.itemsSummary, s.textMuted]} numberOfLines={1}>
                    <Text style={[s.weight700, s.text]}>
                      {itemCount} {itemCount === 1 ? 'item' : 'items'}:{' '}
                    </Text>
                    {itemsSummary}
                  </Text>

                  {/* Bottom Row: Amount & Action Buttons */}
                  <View style={[styles.cardBottomRow, s.lineTop]}>
                    <View>
                      <View style={[s.row, s.gap4]}>
                        <IconifyIcon name={getModeIcon(inv.paymentMethod)} size={12} color={colors.textSecondary} />
                        <Text style={[styles.totalLabel, s.textMuted]}>{inv.paymentMethod.toUpperCase()}</Text>
                      </View>
                      <Text style={[styles.totalAmount, s.text]}>₹{inv.totalAmount.toFixed(2)}</Text>
                    </View>

                    {/* Actions Group */}
                    <View style={styles.actionButtonsRow}>
                      {!!inv.customerPhone && (
                        <TouchableOpacity
                          style={[styles.miniActionBtn, s.softSuccess]}
                          activeOpacity={0.7}
                          onPress={() => handleWhatsApp(inv)}
                          hitSlop={HIT_SLOP}
                          accessibilityLabel="Share on WhatsApp"
                        >
                          <IconifyIcon name="lucide:message-circle" size={16} color={colors.success} />
                        </TouchableOpacity>
                      )}

                      <TouchableOpacity
                        style={[styles.miniActionBtn, s.fillButton]}
                        activeOpacity={0.7}
                        onPress={() => handlePrint(inv)}
                        hitSlop={HIT_SLOP}
                        accessibilityLabel="Print invoice"
                      >
                        <IconifyIcon name="lucide:printer" size={16} color={colors.text} />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.viewReceiptBtn, s.fillPrimary]}
                        activeOpacity={0.8}
                        onPress={() => {
                          setSelectedInvoice(inv);
                          setIsReceiptModalOpen(true);
                        }}
                      >
                        <Text style={[styles.viewReceiptText, s.textOnPrimary]}>Receipt</Text>
                        <IconifyIcon name="lucide:chevron-right" size={14} color={colors.onPrimary} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </Card>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* 4. Tax Invoice Details & Action Inspector Modal */}
      <Modal
        visible={isReceiptModalOpen && !!selectedInvoice}
        title={`Tax Invoice #${selectedInvoice?.invoiceNumber || ''}`}
        onClose={() => {
          setIsReceiptModalOpen(false);
          setSelectedInvoice(null);
        }}
      >
        {selectedInvoice && (
          <View style={styles.modalBody}>
            {/* Store & Tax Header (Point-in-Time Snapshot under CGST Rule 46) */}
            <View style={[styles.receiptStoreBlock, s.lineBottom]}>
              <Text style={[styles.receiptTradeName, s.text]}>
                {selectedInvoice.sellerTradeName || businessProfile.tradeName || 'OptiStore Retailing'}
              </Text>
              <Text style={[styles.receiptMeta, s.textMuted]}>
                {selectedInvoice.sellerAddress || businessProfile.address || 'Counter POS Terminal'}
              </Text>
              {selectedInvoice.sellerGstin || businessProfile.gstin ? (
                <Text style={[styles.receiptGstText, s.textPrimary]}>
                  GSTIN: {selectedInvoice.sellerGstin || businessProfile.gstin}
                </Text>
              ) : null}
            </View>

            {/* Bill Info Grid */}
            <View style={[styles.receiptGrid, s.fillInput, s.line]}>
              <View style={styles.gridCol}>
                <Text style={[styles.gridLabel, s.textMuted]}>INVOICE NUMBER</Text>
                <Text style={[styles.gridVal, s.text]}>#{selectedInvoice.invoiceNumber}</Text>
              </View>
              <View style={styles.gridCol}>
                <Text style={[styles.gridLabel, s.textMuted]}>DATE</Text>
                <Text style={[styles.gridVal, s.text]}>{selectedInvoice.date}</Text>
              </View>
              <View style={styles.gridCol}>
                <Text style={[styles.gridLabel, s.textMuted]}>CUSTOMER</Text>
                <Text style={[styles.gridVal, s.text]} numberOfLines={1}>
                  {selectedInvoice.customerName || 'Walk-in'}
                </Text>
              </View>
              <View style={styles.gridCol}>
                <Text style={[styles.gridLabel, s.textMuted]}>PAYMENT STATUS</Text>
                <View style={s.mt2}>{getStatusBadge(selectedInvoice)}</View>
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
                    <Text style={[styles.tableItemName, s.text]} numberOfLines={2}>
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

              <View style={styles.breakdownRow}>
                <Text style={[styles.breakdownLabel, s.textMuted]}>GST / Tax</Text>
                <Text style={[styles.breakdownVal, s.text]}>₹{selectedInvoice.tax.toFixed(2)}</Text>
              </View>

              <View style={[styles.grandTotalRow, s.lineTop]}>
                <Text style={[styles.grandTotalLabel, s.text]}>GRAND TOTAL</Text>
                <Text style={[styles.grandTotalVal, s.text]}>₹{selectedInvoice.totalAmount.toFixed(2)}</Text>
              </View>

              <Text style={[styles.tenderMethodNote, s.textMuted]}>
                Tendered via: <Text style={[s.weight700, s.text]}>{selectedInvoice.paymentMethod}</Text>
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
                  accessibilityLabel={`Print credit note ${note.invoiceNumber}`}
                >
                  <IconifyIcon name="lucide:printer" size={16} color={colors.text} />
                </TouchableOpacity>
              </View>
            ))}

            {/* Modal Actions */}
            <View style={styles.modalActionButtons}>
              {/* WhatsApp Share Button */}
              {!!selectedInvoice.customerPhone && (
                <TouchableOpacity
                  style={[styles.modalBtn, s.fillWhatsapp]}
                  activeOpacity={0.85}
                  onPress={() => handleWhatsApp(selectedInvoice)}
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
              >
                <IconifyIcon name="lucide:printer" size={18} color={colors.text} />
                <Text style={[styles.modalBtnText, s.text]}>Send to Printer App</Text>
              </TouchableOpacity>

              {/* Share Text */}
              <TouchableOpacity
                style={[styles.modalBtn, s.fillButton, s.line, s.border1]}
                activeOpacity={0.85}
                onPress={() => handleShareText(selectedInvoice)}
              >
                <IconifyIcon name="lucide:share-2" size={18} color={colors.text} />
                <Text style={[styles.modalBtnText, s.text]}>Share Receipt Text</Text>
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
                <TouchableOpacity
                  style={[styles.modalBtn, s.fillSuccess]}
                  activeOpacity={0.85}
                  onPress={() => handleMarkAsPaid(selectedInvoice)}
                >
                  <IconifyIcon name="lucide:check-circle" size={18} color={colors.onStatus} />
                  <Text style={[styles.modalBtnText, s.textOnStatus]}>Mark as PAID (UPI Received)</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      </Modal>

      <ReturnItemsModal bill={returningBill} onClose={() => setReturningBill(null)} />
    </View>
  );
};
