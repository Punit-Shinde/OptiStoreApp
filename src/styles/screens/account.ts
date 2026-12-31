import { StyleSheet } from 'react-native';
import { FIXED, RADII } from '../global';

export const accountStyles = StyleSheet.create({
  aboutTop: { alignItems: 'center', gap: 4, paddingVertical: 24 },
  aboutLogo: { width: 72, height: 72, marginBottom: 8 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  fact: { flexGrow: 1, flexBasis: '45%', gap: 4, padding: 14, borderWidth: 1, borderRadius: RADII.notice },
  receipt: { padding: 14 },
  receiptText: { fontFamily: 'monospace', fontSize: 11, lineHeight: 16, color: FIXED.ink },
});
