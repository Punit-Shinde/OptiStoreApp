import { StyleSheet } from 'react-native';
import { NAV_CLEARANCE, RADII, eyebrow } from '../global';

export const cashRegisterStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: NAV_CLEARANCE,
    gap: 16,
  },
  moduleHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  moduleTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  noShiftCard: {
    padding: 24,
    alignItems: 'center',
  },
  noShiftTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 12,
  },
  noShiftSub: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  cashCard: {
    padding: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cashCardTitle: {
    ...eyebrow,
  },
  cardHeaderTime: {
    fontSize: 11,
    fontWeight: '600',
  },
  cashRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 3,
  },
  cashLabel: {
    fontSize: 13,
    fontFamily: 'monospace',
  },
  cashVal: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  cashDivider: {
    height: 1,
    marginVertical: 10,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: RADII.notice,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  closeShiftBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: RADII.notice,
    borderWidth: 1,
  },
  actionBtnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  actionDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  actionBtnSub: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  txnsCard: {
    padding: 14,
  },
  txnsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  txnsTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 16,
  },
  txnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  typeIconWrap: {
    width: 32,
    height: 32,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txnCategory: {
    fontSize: 13,
    fontWeight: '700',
  },
  txnDesc: {
    fontSize: 11,
    marginTop: 1,
  },
  txnAmount: {
    fontSize: 14,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  txnTime: {
    fontSize: 11,
    marginTop: 2,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  categoryPills: {
    gap: 6,
    marginBottom: 12,
  },
  catChip: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  reconcileSummaryBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: RADII.notice,
    borderWidth: 1,
    marginBottom: 10,
  },
  summaryCol: {
    flex: 1,
    gap: 2,
  },
  summaryLabel: {
    ...eyebrow,
  },
  summaryVal: {
    fontSize: 15,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  varianceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: RADII.field,
    borderWidth: 1,
    marginBottom: 14,
  },
  varianceText: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  denomSectionHeader: {
    ...eyebrow,
    marginBottom: 8,
    marginTop: 4,
  },
  denomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  denomPill: {
    width: 68,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
  },
  denomLabel: {
    fontSize: 12,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  multiplySymbol: {
    fontSize: 13,
    fontWeight: '700',
  },
  denomInput: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderRadius: RADII.field,
    paddingHorizontal: 10,
    fontSize: 15,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  equalsSymbol: {
    fontSize: 13,
    fontWeight: '700',
  },
  denomSubtotal: {
    width: 80,
    textAlign: 'right',
    fontSize: 14,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
});
