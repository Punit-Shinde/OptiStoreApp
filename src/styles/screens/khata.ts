import { StyleSheet } from 'react-native';
import { RADII, eyebrow } from '../global';

export const khataStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  viewport: {
    flex: 1,
  },
  aggregateCardsRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingTop: 8,
    gap: 8,
  },
  aggregateCard: {
    flex: 1,
    padding: 10,
    borderRadius: RADII.notice,
  },
  aggregateCardLabel: {
    ...eyebrow,
  },
  aggregateCardVal: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
});
