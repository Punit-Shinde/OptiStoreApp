import { StyleSheet } from 'react-native';
import { NAV_CLEARANCE, RADII, eyebrow } from '../global';

export const payrollStyles = StyleSheet.create({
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
  dateStepperCard: {
    padding: 12,
    gap: 10,
  },
  stepperTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepperTitle: {
    fontSize: 13,
  },
  snapTodayBtn: {
    minHeight: 36,
    paddingVertical: 6,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  snapTodayText: {
    fontSize: 12,
    fontWeight: '700',
  },
  rosterList: {
    gap: 12,
  },
  emptyCard: {
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
  },
  staffCard: {
    padding: 14,
    gap: 10,
  },
  staffCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  staffName: {
    fontSize: 15,
    fontWeight: '800',
  },
  staffRole: {
    fontSize: 12,
  },
  editIconBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  statsBox: {
    borderRadius: RADII.field,
    padding: 10,
    gap: 8,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statCol: {
    flex: 1,
    gap: 2,
  },
  statColLabel: {
    ...eyebrow,
  },
  statColVal: {
    fontSize: 13,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  statDivider: {
    width: 1,
    height: 24,
    marginHorizontal: 8,
  },
  statsDividerHorizontal: {
    height: 1,
    width: '100%',
  },
  actionSection: {
    gap: 6,
  },
  attendanceSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  attendanceButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  attBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.field,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  attBtnText: {
    fontSize: 12,
  },
  cardActionRow: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 10,
  },
  outlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  outlineBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  settleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  settleBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  typeChip: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: RADII.field,
    marginTop: 8,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  settleSummaryCard: {
    borderRadius: RADII.field,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
    gap: 4,
  },
  settleSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  settleSummaryLabel: {
    fontSize: 12,
  },
  settleSummaryVal: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  settleSummaryDivider: {
    height: 1,
    marginVertical: 4,
  },
});
