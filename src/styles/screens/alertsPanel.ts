import { StyleSheet } from 'react-native';
import { RADII } from '../global';

export const alertsPanelStyles = StyleSheet.create({
  container: { gap: 10 },
  empty: { alignItems: 'center', padding: 24, gap: 6 },
  card: { borderRadius: RADII.notice, padding: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemTitle: { fontSize: 14, fontWeight: '700' },
  itemSub: { fontSize: 12, marginTop: 3 },
  count: { fontSize: 13, fontWeight: '700' },
  heading: { fontSize: 12, fontWeight: '700', marginTop: 6 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
});
