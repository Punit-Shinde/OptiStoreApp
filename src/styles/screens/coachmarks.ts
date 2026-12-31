import { StyleSheet } from 'react-native';
import { FIXED, RADII } from '../global';

export const coachmarksStyles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 998, elevation: 19 },
  main: { flex: 1, backgroundColor: FIXED.scrim, justifyContent: 'flex-end', padding: 16 },
  card: { borderRadius: RADII.notice, padding: 18 },
  pointer: { alignSelf: 'flex-end', paddingTop: 6, marginRight: 16 },
  dots: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  title: { fontSize: 17, fontWeight: '800' },
  text: { fontSize: 14, lineHeight: 20, marginTop: 6 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 },
  skip: { minHeight: 40, minWidth: 48, justifyContent: 'center' },
  skipText: { fontSize: 14, fontWeight: '600' },
});
