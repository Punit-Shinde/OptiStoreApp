import { StyleSheet } from 'react-native';
import { NAV_CLEARANCE, RADII, eyebrow } from '../global';

export const accountingStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: NAV_CLEARANCE,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  summaryCard: {
    padding: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardHeaderTitle: {
    ...eyebrow,
  },
  cardSubTitle: {
    fontSize: 11,
    marginTop: 2,
    marginBottom: 12,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 4,
  },
  metricLabel: {
    fontSize: 13,
  },
  metricVal: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  divider: {
    height: 1,
    marginVertical: 8,
  },
  netPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  netPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  sectionCard: {
    padding: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  sectionSub: {
    fontSize: 12,
    marginTop: 2,
  },
  gstMetricBox: {
    flexDirection: 'row',
    borderRadius: RADII.field,
    paddingVertical: 10,
    paddingHorizontal: 8,
    marginTop: 4,
  },
  gstCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  gstColDivider: {
    width: 1,
    height: '100%',
  },
  gstColLabel: {
    ...eyebrow,
    textAlign: 'center',
  },
  gstColVal: {
    fontSize: 13,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 14,
  },
  expRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  expNotes: {
    fontSize: 13,
    fontWeight: '700',
  },
  expDate: {
    fontSize: 11,
  },
  receiptTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  receiptTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  expAmount: {
    fontSize: 14,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6,
  },
  receiptPickerBox: {
    borderWidth: 1,
    borderRadius: RADII.field,
    padding: 10,
    marginBottom: 12,
  },
  receiptPromptContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  receiptPromptText: {
    fontSize: 13,
    fontWeight: '700',
  },
  receiptPreviewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  receiptThumb: {
    width: 44,
    height: 44,
    borderRadius: 6,
  },
  receiptAttachTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  receiptAttachSub: {
    fontSize: 11,
    marginTop: 1,
  },
  hsnCard: {
    padding: 12,
    borderRadius: RADII.field,
    marginBottom: 8,
  },
  hsnTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  hsnCode: {
    fontSize: 13,
    fontWeight: '800',
  },
  hsnTaxable: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  hsnTaxRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 6,
  },
  hsnTaxItem: {
    fontSize: 12,
    fontFamily: 'monospace',
  },
  hsnTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 6,
  },
});
