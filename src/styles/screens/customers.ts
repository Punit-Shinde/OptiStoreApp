import { StyleSheet } from 'react-native';
import { NAV_CLEARANCE, RADII } from '../global';

export const customersStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: NAV_CLEARANCE,
  },
  listHead: {
    gap: 12,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  card: {
    padding: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  name: {
    fontSize: 15,
    fontWeight: '800',
  },
  meta: {
    fontSize: 12,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 10,
    borderRadius: RADII.field,
    marginVertical: 8,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  statVal: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
    textAlign: 'center',
  },
  quickKhataActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 6,
  },
  actionBtn: {
    flexGrow: 1,
    flexBasis: '45%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: RADII.field,
    borderWidth: 1,
    gap: 4,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 6,
  },
  gstText: {
    fontSize: 12,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6,
  },
  tierRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  tierChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statementRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderRadius: RADII.field,
    borderWidth: 1,
    marginBottom: 8,
  },
  statementDate: {
    fontSize: 11,
    marginBottom: 2,
  },
  statementNotes: {
    fontSize: 13,
    fontWeight: '700',
  },
  statementAmount: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 2,
  },
});
