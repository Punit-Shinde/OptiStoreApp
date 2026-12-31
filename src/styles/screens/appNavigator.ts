import { StyleSheet } from 'react-native';
import { RADII } from '../global';

export const appNavigatorStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  globalSearchOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
    elevation: 20,
  },
  loadingContainer: {
    flex: 1,
  },
  headerWrapper: {
    borderBottomWidth: 1,
  },
  topNavbar: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  brandCluster: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 2,
    flex: 1,
    marginRight: 8,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  verticalBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.field,
  },
  verticalBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  alertIndicatorDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  content: {
    flex: 1,
  },
});
