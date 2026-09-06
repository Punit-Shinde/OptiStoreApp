import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Share,
  Platform,
} from 'react-native';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore, type Invoice, type InvoiceStatus } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { sendInvoiceWhatsApp } from '../lib/messaging';

export interface InvoicesScreenProps {
  onNewBill?: () => void;
}

export type InvoiceFilter = 'ALL' | 'PAID' | 'PENDING' | 'TODAY';

export const InvoicesScreen: React.FC<InvoicesScreenProps> = ({ onNewBill }) => {
  const {
    invoices,
    updateInvoiceStatus,
    businessProfile,
    colors,
    themeMode,
    reloadFromDatabase,
  } = useAppStore();

  const isDarkMode =
    colors.background === '#09090B' ||
    colors.text === '#FAFAFA' ||
    themeMode === 'dark';

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<InvoiceFilter>('ALL');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);

  // Today's date string matching standard YYYY-MM-DD format
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Summary Metrics
  const totalCount = invoices.length;
  const totalRevenue = invoices
    .filter((inv) => inv.status !== 'Cancelled')
    .reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);

  const pendingAmount = invoices
    .filter((inv) => inv.status === 'Pending')
    .reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);

  const paidCount = invoices.filter((inv) => inv.status === 'Paid').length;
  const pendingCount = invoices.filter((inv) => inv.status === 'Pending').length;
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
        if (statusFilter === 'PAID' && inv.status !== 'Paid') return false;
        if (statusFilter === 'PENDING' && inv.status !== 'Pending') return false;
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
        `Status: ${inv.status.toUpperCase()}\n\n` +
        `${businessProfile.tradeName || 'OptiStore'}`;

      await Share.share({
        message,
        title: `Invoice #${inv.invoiceNumber}`,
      });
    } catch (err: any) {
      console.error('[InvoicesScreen] Share text failed:', err);
    }
  };

  // Handle Thermal Print Simulation
  const handlePrint = (inv: Invoice) => {
    Alert.alert(
      'Thermal Spooler',
      `Invoice #${inv.invoiceNumber} (₹${inv.totalAmount.toFixed(2)}) sent to counter thermal receipt printer.`
    );
  };

  // Handle WhatsApp Receipt
  const handleWhatsApp = async (inv: Invoice) => {
    if (!inv.customerPhone) {
      Alert.alert(
        'Phone Number Required',
        'This invoice has no customer phone number. Please view receipt to copy or share text.'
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
  const getStatusBadge = (status: InvoiceStatus) => {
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

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* 1. Quick Stats Metric Cards */}
      <View style={styles.metricsRow}>
        <Card style={[styles.metricCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>TOTAL INVOICES</Text>
          <Text style={[styles.metricVal, { color: colors.text }]}>{totalCount}</Text>
          <Text style={[styles.metricSub, { color: colors.textSecondary }]}>All-time generated</Text>
        </Card>

        <Card style={[styles.metricCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>BILLED REVENUE</Text>
          <Text style={[styles.metricVal, { color: colors.primary }]}>
            ₹{Math.round(totalRevenue).toLocaleString('en-IN')}
          </Text>
          <Text style={[styles.metricSub, { color: colors.success }]}>
            {paidCount} settled bills
          </Text>
        </Card>

        <Card style={[styles.metricCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>KHATA / PENDING</Text>
          <Text style={[styles.metricVal, { color: pendingAmount > 0 ? colors.danger : colors.textSecondary }]}>
            ₹{Math.round(pendingAmount).toLocaleString('en-IN')}
          </Text>
          <Text style={[styles.metricSub, { color: pendingCount > 0 ? colors.danger : colors.textSecondary }]}>
            {pendingCount} credit bills
          </Text>
        </Card>
      </View>

      {/* 2. Search & Filter Bar */}
      <View style={[styles.filterBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        {/* Search Input Box */}
        <View style={[styles.searchBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
          <IconifyIcon name="lucide:search" size={16} color={colors.textSecondary} />
          <TextInput
            placeholder="Search invoice #, customer name, phone..."
            placeholderTextColor={colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <IconifyIcon name="lucide:x" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter Pills Scroll */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillsScroll}
        >
          <TouchableOpacity
            style={[
              styles.pillBtn,
              { backgroundColor: colors.inputBg, borderColor: colors.border },
              statusFilter === 'ALL' && { backgroundColor: colors.primary, borderColor: colors.primary },
            ]}
            onPress={() => setStatusFilter('ALL')}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.pillText,
                { color: statusFilter === 'ALL' ? (isDarkMode ? '#09090B' : '#FFFFFF') : colors.text },
              ]}
            >
              All Bills ({totalCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.pillBtn,
              { backgroundColor: colors.inputBg, borderColor: colors.border },
              statusFilter === 'TODAY' && { backgroundColor: colors.primary, borderColor: colors.primary },
            ]}
            onPress={() => setStatusFilter('TODAY')}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.pillText,
                { color: statusFilter === 'TODAY' ? (isDarkMode ? '#09090B' : '#FFFFFF') : colors.text },
              ]}
            >
              Today ({todayCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.pillBtn,
              { backgroundColor: colors.inputBg, borderColor: colors.border },
              statusFilter === 'PAID' && { backgroundColor: colors.success, borderColor: colors.success },
            ]}
            onPress={() => setStatusFilter('PAID')}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.pillText,
                { color: statusFilter === 'PAID' ? '#FFFFFF' : colors.text },
              ]}
            >
              Paid ({paidCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.pillBtn,
              { backgroundColor: colors.inputBg, borderColor: colors.border },
              statusFilter === 'PENDING' && { backgroundColor: colors.danger, borderColor: colors.danger },
            ]}
            onPress={() => setStatusFilter('PENDING')}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.pillText,
                { color: statusFilter === 'PENDING' ? '#FFFFFF' : colors.text },
              ]}
            >
              Pending / Khata ({pendingCount})
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* 3. Invoices List Feed */}
      <ScrollView
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {filteredInvoices.length === 0 ? (
          <EmptyState
            title={searchQuery ? 'No Matching Invoices' : 'No Invoices Yet'}
            description={
              searchQuery
                ? 'Try searching with a different invoice number or customer name.'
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
              <Card
                key={inv.id}
                style={[styles.invoiceCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                {/* Top Row: Invoice # + Status Badge */}
                <View style={styles.cardTopRow}>
                  <View style={styles.invNumberCluster}>
                    <IconifyIcon name="lucide:receipt" size={18} color={colors.primary} />
                    <Text style={[styles.invoiceNumText, { color: colors.text }]}>
                      #{inv.invoiceNumber}
                    </Text>
                    {inv.channel && (
                      <Badge
                        label={inv.channel.toUpperCase()}
                        variant={inv.channel === 'wholesale' ? 'primary' : 'neutral'}
                        style={{ marginLeft: 4 }}
                      />
                    )}
                  </View>

                  {getStatusBadge(inv.status)}
                </View>

                {/* Middle Row: Customer info, Date & Payment Mode */}
                <View style={styles.cardMidRow}>
                  <View style={styles.customerCluster}>
                    <IconifyIcon name="lucide:user" size={14} color={colors.textSecondary} />
                    <Text style={[styles.customerName, { color: colors.text }]} numberOfLines={1}>
                      {inv.customerName || 'Walk-in Retail Customer'}
                    </Text>
                    {inv.customerPhone && (
                      <Text style={[styles.customerPhone, { color: colors.textSecondary }]}>
                        • {inv.customerPhone}
                      </Text>
                    )}
                  </View>

                  <Text style={[styles.invoiceDate, { color: colors.textSecondary }]}>
                    {inv.date}
                  </Text>
                </View>

                {/* Items preview preview snippet */}
                <Text style={[styles.itemsSummary, { color: colors.textSecondary }]} numberOfLines={1}>
                  <Text style={{ fontWeight: '700', color: colors.text }}>{itemCount} {itemCount === 1 ? 'item' : 'items'}: </Text>
                  {itemsSummary}
                </Text>

                {/* Bottom Row: Amount & Action Buttons */}
                <View style={[styles.cardBottomRow, { borderTopColor: colors.border }]}>
                  <View>
                    <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
                      MODE: {inv.paymentMethod.toUpperCase()}
                    </Text>
                    <Text style={[styles.totalAmount, { color: colors.text }]}>
                      ₹{inv.totalAmount.toFixed(2)}
                    </Text>
                  </View>

                  {/* Actions Group */}
                  <View style={styles.actionButtonsRow}>
                    {inv.customerPhone && (
                      <TouchableOpacity
                        style={[styles.miniActionBtn, { backgroundColor: 'rgba(34, 197, 94, 0.1)' }]}
                        activeOpacity={0.7}
                        onPress={() => handleWhatsApp(inv)}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <IconifyIcon name="lucide:message-circle" size={16} color="#22C55E" />
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      style={[styles.miniActionBtn, { backgroundColor: colors.inputBg }]}
                      activeOpacity={0.7}
                      onPress={() => handlePrint(inv)}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <IconifyIcon name="lucide:printer" size={16} color={colors.text} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.viewReceiptBtn, { backgroundColor: colors.primary }]}
                      activeOpacity={0.8}
                      onPress={() => {
                        setSelectedInvoice(inv);
                        setIsReceiptModalOpen(true);
                      }}
                    >
                      <Text
                        style={[
                          styles.viewReceiptText,
                          { color: isDarkMode ? '#09090B' : '#FFFFFF' },
                        ]}
                      >
                        Receipt
                      </Text>
                      <IconifyIcon
                        name="lucide:chevron-right"
                        size={14}
                        color={isDarkMode ? '#09090B' : '#FFFFFF'}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>
            );
          })
        )}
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
            {/* Store & Tax Header */}
            <View style={[styles.receiptStoreBlock, { borderBottomColor: colors.border }]}>
              <Text style={[styles.receiptTradeName, { color: colors.text }]}>
                {businessProfile.tradeName || 'OptiStore Retailing'}
              </Text>
              <Text style={[styles.receiptMeta, { color: colors.textSecondary }]}>
                {businessProfile.address || 'Counter POS Terminal'}
              </Text>
              {businessProfile.gstin ? (
                <Text style={[styles.receiptGstText, { color: colors.primary }]}>
                  GSTIN: {businessProfile.gstin}
                </Text>
              ) : null}
            </View>

            {/* Bill Info Grid */}
            <View style={[styles.receiptGrid, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
              <View style={styles.gridCol}>
                <Text style={[styles.gridLabel, { color: colors.textSecondary }]}>INVOICE NUMBER</Text>
                <Text style={[styles.gridVal, { color: colors.text }]}>#{selectedInvoice.invoiceNumber}</Text>
              </View>
              <View style={styles.gridCol}>
                <Text style={[styles.gridLabel, { color: colors.textSecondary }]}>DATE & TIME</Text>
                <Text style={[styles.gridVal, { color: colors.text }]}>{selectedInvoice.date}</Text>
              </View>
              <View style={styles.gridCol}>
                <Text style={[styles.gridLabel, { color: colors.textSecondary }]}>CUSTOMER</Text>
                <Text style={[styles.gridVal, { color: colors.text }]} numberOfLines={1}>
                  {selectedInvoice.customerName || 'Walk-in'}
                </Text>
              </View>
              <View style={styles.gridCol}>
                <Text style={[styles.gridLabel, { color: colors.textSecondary }]}>PAYMENT STATUS</Text>
                <View style={{ marginTop: 2 }}>{getStatusBadge(selectedInvoice.status)}</View>
              </View>
            </View>

            {/* Line Items Table */}
            <View style={styles.itemsTableSection}>
              <View style={[styles.tableHeaderRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.thText, { flex: 2, color: colors.textSecondary }]}>ITEM</Text>
                <Text style={[styles.thText, { flex: 1, textAlign: 'center', color: colors.textSecondary }]}>QTY</Text>
                <Text style={[styles.thText, { flex: 1, textAlign: 'right', color: colors.textSecondary }]}>RATE</Text>
                <Text style={[styles.thText, { flex: 1.2, textAlign: 'right', color: colors.textSecondary }]}>TOTAL</Text>
              </View>

              {selectedInvoice.items.map((item, idx) => (
                <View key={idx} style={[styles.tableRow, { borderBottomColor: colors.border }]}>
                  <View style={{ flex: 2 }}>
                    <Text style={[styles.tableItemName, { color: colors.text }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={[styles.tableItemSku, { color: colors.textSecondary }]}>
                      SKU: {item.sku || 'N/A'}
                    </Text>
                  </View>
                  <Text style={[styles.tableItemQty, { flex: 1, color: colors.text }]}>
                    {item.quantity} {item.unit || 'pcs'}
                  </Text>
                  <Text style={[styles.tableItemRate, { flex: 1, color: colors.textSecondary }]}>
                    ₹{item.price.toFixed(2)}
                  </Text>
                  <Text style={[styles.tableItemTotal, { flex: 1.2, color: colors.text }]}>
                    ₹{(item.price * item.quantity).toFixed(2)}
                  </Text>
                </View>
              ))}
            </View>

            {/* Financial Breakdown */}
            <View style={[styles.breakdownCard, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
              <View style={styles.breakdownRow}>
                <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>Subtotal</Text>
                <Text style={[styles.breakdownVal, { color: colors.text }]}>
                  ₹{selectedInvoice.subtotal.toFixed(2)}
                </Text>
              </View>

              {selectedInvoice.discount > 0 && (
                <View style={styles.breakdownRow}>
                  <Text style={[styles.breakdownLabel, { color: colors.danger }]}>Discount</Text>
                  <Text style={[styles.breakdownVal, { color: colors.danger }]}>
                    -₹{selectedInvoice.discount.toFixed(2)}
                  </Text>
                </View>
              )}

              <View style={styles.breakdownRow}>
                <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>GST / Tax</Text>
                <Text style={[styles.breakdownVal, { color: colors.text }]}>
                  ₹{selectedInvoice.tax.toFixed(2)}
                </Text>
              </View>

              <View style={[styles.grandTotalRow, { borderTopColor: colors.border }]}>
                <Text style={[styles.grandTotalLabel, { color: colors.text }]}>GRAND TOTAL</Text>
                <Text style={[styles.grandTotalVal, { color: colors.primary }]}>
                  ₹{selectedInvoice.totalAmount.toFixed(2)}
                </Text>
              </View>

              <Text style={[styles.tenderMethodNote, { color: colors.textSecondary }]}>
                Tendered via: <Text style={{ fontWeight: '700', color: colors.text }}>{selectedInvoice.paymentMethod}</Text>
              </Text>
            </View>

            {/* Modal Actions */}
            <View style={styles.modalActionButtons}>
              {/* WhatsApp Share Button */}
              {selectedInvoice.customerPhone && (
                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: '#22C55E' }]}
                  activeOpacity={0.85}
                  onPress={() => handleWhatsApp(selectedInvoice)}
                >
                  <IconifyIcon name="lucide:message-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.modalBtnText}>Share on WhatsApp</Text>
                </TouchableOpacity>
              )}

              {/* Thermal Print */}
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: colors.inputBg, borderColor: colors.border, borderWidth: 1 }]}
                activeOpacity={0.85}
                onPress={() => handlePrint(selectedInvoice)}
              >
                <IconifyIcon name="lucide:printer" size={18} color={colors.text} />
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Print Thermal Slip</Text>
              </TouchableOpacity>

              {/* Share Text */}
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: colors.inputBg, borderColor: colors.border, borderWidth: 1 }]}
                activeOpacity={0.85}
                onPress={() => handleShareText(selectedInvoice)}
              >
                <IconifyIcon name="lucide:share-2" size={18} color={colors.text} />
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Share Receipt Text</Text>
              </TouchableOpacity>

              {/* Mark Paid (if Pending) */}
              {selectedInvoice.status === 'Pending' && (
                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: colors.success }]}
                  activeOpacity={0.85}
                  onPress={() => handleMarkAsPaid(selectedInvoice)}
                >
                  <IconifyIcon name="lucide:check-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.modalBtnText}>Mark as PAID (Clear Due)</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  metricsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 8,
  },
  metricCard: {
    flex: 1,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  metricVal: {
    fontSize: 16,
    fontWeight: '900',
    marginTop: 2,
  },
  metricSub: {
    fontSize: 10,
    marginTop: 2,
  },
  filterBar: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
  pillsScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  pillBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 12,
  },
  invoiceCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  invNumberCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  invoiceNumText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  cardMidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customerCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  customerName: {
    fontSize: 13,
    fontWeight: '700',
  },
  customerPhone: {
    fontSize: 11.5,
  },
  invoiceDate: {
    fontSize: 11.5,
  },
  itemsSummary: {
    fontSize: 12,
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 2,
  },
  totalLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: '900',
    marginTop: 1,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewReceiptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 8,
    gap: 4,
  },
  viewReceiptText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  // Modal Styles
  modalBody: {
    gap: 14,
    paddingBottom: 10,
  },
  receiptStoreBlock: {
    alignItems: 'center',
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 2,
  },
  receiptTradeName: {
    fontSize: 18,
    fontWeight: '900',
  },
  receiptMeta: {
    fontSize: 12,
  },
  receiptGstText: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  receiptGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    gap: 10,
  },
  gridCol: {
    width: '48%',
  },
  gridLabel: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  gridVal: {
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 2,
  },
  itemsTableSection: {
    width: '100%',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    paddingBottom: 6,
    borderBottomWidth: 1,
  },
  thText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  tableItemName: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  tableItemSku: {
    fontSize: 10.5,
  },
  tableItemQty: {
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '600',
  },
  tableItemRate: {
    fontSize: 12,
    textAlign: 'right',
  },
  tableItemTotal: {
    fontSize: 12.5,
    textAlign: 'right',
    fontWeight: '800',
  },
  breakdownCard: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  breakdownLabel: {
    fontSize: 12,
  },
  breakdownVal: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 8,
    marginTop: 4,
  },
  grandTotalLabel: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  grandTotalVal: {
    fontSize: 18,
    fontWeight: '900',
  },
  tenderMethodNote: {
    fontSize: 11,
    marginTop: 4,
  },
  modalActionButtons: {
    gap: 8,
    marginTop: 4,
  },
  modalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderRadius: 10,
    gap: 8,
  },
  modalBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
});
