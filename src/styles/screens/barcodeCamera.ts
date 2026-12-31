import { StyleSheet } from 'react-native';
import { FIXED, RADII } from '../global';

export const barcodeCameraStyles = StyleSheet.create({
  cameraModalContainer: {
    flex: 1,
  },
  cameraHeader: {
    position: 'absolute',
    top: 50,
    left: 20,
    right: 20,
    zIndex: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cameraTitle: {
    color: FIXED.white,
    fontSize: 17,
    fontWeight: '800',
  },
  cameraCloseBtn: {
    padding: 8,
    borderRadius: RADII.notice,
    backgroundColor: FIXED.photoLabel,
  },
  scannerOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerTargetBox: {
    width: 250,
    height: 250,
    position: 'relative',
  },
  targetCorner: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: FIXED.white,
  },
  targetTopLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
  },
  targetTopRight: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
  },
  targetBottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
  },
  targetBottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
  },
  scannerInstructionText: {
    color: FIXED.white,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 20,
    backgroundColor: FIXED.photoLabel,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
});
