import { StyleSheet, type ViewStyle } from 'react-native';
import type { Box, TourPlace } from '../../lib/tourLayout';
import { FIXED, RADII } from '../global';

export const pageTourStyles = StyleSheet.create({
  // Above the corner buttons and the account
  layer: { ...StyleSheet.absoluteFill, zIndex: 1000, elevation: 21 },
  shade: { backgroundColor: FIXED.scrim },
  hole: { borderWidth: 3, borderRadius: RADII.field },
  card: { flexShrink: 1, width: '100%', maxWidth: 480, alignSelf: 'center', borderRadius: RADII.notice, padding: 16 },
  count: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: 17, fontWeight: '800', marginTop: 4 },
  words: { flexGrow: 0, flexShrink: 1 },
  text: { fontSize: 14, lineHeight: 20, marginTop: 6 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 14 },
  skip: { minHeight: 40, minWidth: 48, justifyContent: 'center' },
  skipText: { fontSize: 14, fontWeight: '600' },
});

export const tourBox = ({ x, y, width, height }: Box, align?: TourPlace['align']): ViewStyle => ({
  position: 'absolute',
  left: x,
  top: y,
  width,
  height,
  justifyContent: align,
});
