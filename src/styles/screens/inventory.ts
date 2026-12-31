import { StyleSheet } from 'react-native';
import { NAV_CLEARANCE, RADII } from '../global';

export const inventoryStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: NAV_CLEARANCE,
  },
  heroWrap: {
    marginBottom: 16,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  actionHeader: {
    marginBottom: 16,
    gap: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 42,
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  list: {
    gap: 12,
  },
  productCard: {
    padding: 14,
  },
  productHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  productName: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 2,
  },
  productMeta: {
    fontSize: 12,
  },
  priceRow: {
    flexDirection: 'row',
    gap: 24,
    marginBottom: 12,
  },
  priceLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  priceVal: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 1,
  },
  cardActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 10,
    justifyContent: 'space-around',
  },
  cardActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 40,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  cardActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalDesc: {
    fontSize: 13,
    marginBottom: 12,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
    marginTop: 4,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.field,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productThumbWrap: {
    width: 44,
    height: 44,
    borderRadius: RADII.field,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  productThumbImg: {
    width: '100%',
    height: '100%',
    borderRadius: RADII.field,
    resizeMode: 'cover',
  },
  productThumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  productThumbPlaceholderText: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 1,
  },
  modalImageSection: {
    alignItems: 'center',
    marginBottom: 14,
  },
  modalImagePicker: {
    width: '100%',
    height: 110,
    borderRadius: RADII.notice,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  modalImagePreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  modalImagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  modalImagePlaceholderText: {
    fontSize: 13,
    fontWeight: '700',
  },
  modalImageSubText: {
    fontSize: 11,
  },
  modalRemoveImageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  modalRemoveImageText: {
    fontSize: 12,
    fontWeight: '700',
  },
  barcodeInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.notice,
    borderWidth: 1,
    height: 48,
    paddingLeft: 12,
    paddingRight: 4,
  },
  barcodeTextInput: {
    flex: 1,
    fontSize: 14,
  },
  barcodeScanBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slabBtn: {
    flexGrow: 1,
    minWidth: 52,
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: RADII.field,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bomContainer: {
    borderWidth: 1,
    borderRadius: RADII.notice,
    padding: 12,
    marginBottom: 14,
    marginTop: 6,
  },
  bomTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  bomDesc: {
    fontSize: 12,
    marginBottom: 10,
  },
  bomList: {
    gap: 8,
    marginBottom: 10,
  },
  bomItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  bomItemName: {
    fontSize: 13,
    fontWeight: '700',
  },
  bomItemMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  bomItemDeleteBtn: {
    padding: 6,
  },
  bomEmptyText: {
    fontSize: 12,
    fontStyle: 'italic',
    marginBottom: 8,
  },
  bomAddSection: {
    marginTop: 4,
    borderTopWidth: 1,
    paddingTop: 8,
  },
  bomAddInputsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
