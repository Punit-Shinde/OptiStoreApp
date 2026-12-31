import { StyleSheet } from 'react-native';
import { NAV_CLEARANCE, RADII, eyebrow } from '../global';

export const analyticsStyles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: NAV_CLEARANCE, gap: 12 },
  headerRow: {
    gap: 10,
    marginBottom: 4,
  },
  headerTitle: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  headerSub: { fontSize: 12, marginTop: 2 },
  dashCard: { padding: 16 },
  dashCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  dashCardTitle: {
    ...eyebrow,
  },
  dashRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3.5,
  },
  dashLabel: { flexShrink: 1, marginRight: 8, fontSize: 13, fontFamily: 'monospace' },
  dashVal: { fontSize: 13, fontWeight: '700', fontFamily: 'monospace' },
  dashDivider: { height: 1, marginVertical: 8 },
  sectionHeading: {
    ...eyebrow,
    marginTop: 4,
    marginBottom: 2,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  actionCard: {
    flexBasis: '46%',
    flexGrow: 1,
    minWidth: 144,
    borderRadius: RADII.notice,
    padding: 14,
    gap: 4,
  },
  actionIconWrap: {
    width: 36,
    height: 36,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  actionTitle: { fontSize: 13.5, fontWeight: '700' },
  actionSub: { fontSize: 12, marginTop: 2 },
});
