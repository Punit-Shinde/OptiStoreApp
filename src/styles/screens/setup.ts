import { StyleSheet } from 'react-native';
import { RADII } from '../global';

export const setupStyles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  stepBadge: { alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 6 },
  progress: { flexDirection: 'row', gap: 6, marginBottom: 16 },
  progressPart: { flex: 1, height: 4, borderRadius: 2 },
  title: { fontSize: 22, fontWeight: '800', marginTop: 4, marginBottom: 4 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 68,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderRadius: RADII.notice,
  },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1 },
});
