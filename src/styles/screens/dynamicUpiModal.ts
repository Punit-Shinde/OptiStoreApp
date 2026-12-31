import { StyleSheet } from 'react-native';
import { FIXED, RADII, eyebrow } from '../global';

export const dynamicUpiModalStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: FIXED.scrim,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalWrapper: {
    width: '100%',
    maxWidth: 420,
  },
  modalCard: {
    borderRadius: RADII.notice,
    borderWidth: 1,
    overflow: 'hidden',
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  upiIconBadge: {
    width: 38,
    height: 38,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  headerSub: {
    fontSize: 11,
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
  },
  closeBtnText: {
    fontSize: 18,
    fontWeight: '800',
  },
  content: {
    padding: 18,
    alignItems: 'center',
  },
  amountCard: {
    width: '100%',
    padding: 12,
    borderRadius: RADII.notice,
    alignItems: 'center',
    marginBottom: 16,
  },
  amountLabel: {
    ...eyebrow,
  },
  amountVal: {
    fontSize: 26,
    fontWeight: '800',
    marginTop: 2,
  },
  vpaSub: {
    fontSize: 12,
    marginTop: 3,
  },
  qrContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  qrWrapper: {
    padding: 12,
    backgroundColor: FIXED.white,
    borderRadius: RADII.notice,
  },
  invoiceNotice: {
    fontSize: 12,
    marginTop: 8,
  },
  inputSection: {
    width: '100%',
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.field,
    paddingHorizontal: 12,
    height: 44,
  },
  textInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
  },
  actionsGroup: {
    width: '100%',
    gap: 10,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: RADII.notice,
    gap: 8,
  },
  ctaButtonText: {
    fontSize: 15,
    fontWeight: '800',
  },
  pendingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: RADII.notice,
    borderWidth: 1.5,
    gap: 8,
  },
  pendingButtonText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
