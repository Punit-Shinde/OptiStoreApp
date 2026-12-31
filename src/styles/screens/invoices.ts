import { StyleSheet } from 'react-native';
import { NAV_CLEARANCE, RADII, eyebrow } from '../global';

export const invoicesStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  heroWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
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
    alignItems: 'center',
  },
  metricLabel: {
    ...eyebrow,
  },
  metricVal: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  metricSub: {
    fontSize: 11,
    marginTop: 2,
  },
  filterBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: RADII.field,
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
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.notice,
    backgroundColor: 'transparent',
  },
  pillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  listContent: {
    padding: 16,
    paddingBottom: NAV_CLEARANCE,
    gap: 12,
  },
  invoiceCard: {
    padding: 14,
    gap: 10,
  },
  cardTopRow: {
    flexWrap: 'wrap',
    gap: 6,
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
    fontSize: 12,
  },
  invoiceDate: {
    fontSize: 12,
  },
  itemsSummary: {
    fontSize: 12,
  },
  cardBottomRow: {
    flexWrap: 'wrap',
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 2,
  },
  totalLabel: {
    ...eyebrow,
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 1,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniActionBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewReceiptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    minHeight: 40,
    borderRadius: RADII.field,
    gap: 4,
  },
  viewReceiptText: {
    fontSize: 13,
    fontWeight: '800',
  },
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
    fontWeight: '800',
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
    borderRadius: RADII.field,
    borderWidth: 1,
    padding: 10,
    gap: 10,
  },
  gridCol: {
    width: '48%',
  },
  gridLabel: {
    ...eyebrow,
  },
  gridVal: {
    fontSize: 13,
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
    ...eyebrow,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  tableItemName: {
    fontSize: 13,
    fontWeight: '700',
  },
  tableItemSku: {
    fontSize: 11,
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
    fontSize: 13,
    textAlign: 'right',
    fontWeight: '800',
  },
  breakdownCard: {
    borderRadius: RADII.field,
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
    fontSize: 13,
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
    fontSize: 14,
    fontWeight: '800',
  },
  grandTotalVal: {
    fontSize: 18,
    fontWeight: '800',
  },
  tenderMethodNote: {
    fontSize: 11,
    marginTop: 4,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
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
    borderRadius: RADII.field,
    gap: 8,
  },
  modalBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
