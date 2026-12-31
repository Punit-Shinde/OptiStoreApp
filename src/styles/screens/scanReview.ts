import { StyleSheet } from 'react-native';
import { FIXED, RADII } from '../global';

export const scanReviewStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  headerBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  previewStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: RADII.notice,
    borderWidth: 1,
  },
  thumbnailImage: {
    width: 50,
    height: 65,
    borderRadius: 6,
    backgroundColor: FIXED.photoBackdrop,
  },
  previewNotice: {
    fontSize: 13,
    fontWeight: '700',
  },
  previewSub: {
    fontSize: 11,
    marginTop: 2,
  },
  metaCard: {
    padding: 14,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 8,
  },
  tableCard: {
    padding: 14,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  tableTotalVal: {
    fontSize: 16,
    fontWeight: '800',
  },
  itemReviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
  },
  itemSub: {
    fontSize: 12,
    marginTop: 2,
  },
  skuMatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  skuMatchText: {
    fontSize: 11,
    fontWeight: '700',
  },
  itemLineTotal: {
    fontSize: 14,
    fontWeight: '800',
  },
  fallbackContainer: {
    flex: 1,
  },
  pinnedViewer: {
    flex: 2,
    minHeight: 170,
    backgroundColor: FIXED.photoBackdrop,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinnedImage: {
    width: '95%',
    height: '95%',
  },
  pinchHint: {
    position: 'absolute',
    bottom: 8,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: FIXED.photoLabel,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.notice,
  },
  pinchHintText: {
    color: FIXED.white,
    fontSize: 12,
    fontWeight: '700',
  },
  bottomFormArea: {
    flex: 3,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  payChoiceBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADII.field,
    borderWidth: 1,
    alignItems: 'center',
  },
});
