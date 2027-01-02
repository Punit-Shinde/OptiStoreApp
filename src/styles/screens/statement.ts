import { StyleSheet } from 'react-native';
import { RADII } from '../global';

export const statementStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderRadius: RADII.field,
    borderWidth: 1,
    marginBottom: 8,
  },
  date: { fontSize: 12, marginBottom: 2 },
  notes: { fontSize: 13, fontWeight: '700' },
  amount: { fontSize: 13, fontWeight: '800', marginBottom: 2 },
});
