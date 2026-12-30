import { Platform, StatusBar, StyleSheet } from 'react-native';
import { FIXED, RADII, darkColors, eyebrow } from './global';

/**
 * Layout of each screen: sizes, spacing and alignment. Colours come from global.ts, so nothing here
 * changes between light and dark mode.
 */

export const alertsPanelStyles = StyleSheet.create({
  container: { gap: 10 },
  empty: { alignItems: 'center', padding: 24, gap: 6 },
  card: { borderRadius: RADII.notice, padding: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemTitle: { fontSize: 14, fontWeight: '700' },
  itemSub: { fontSize: 12, marginTop: 3 },
  count: { fontSize: 13, fontWeight: '700' },
  heading: { fontSize: 12, fontWeight: '700', marginTop: 6 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
});

export const coachmarksStyles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 998, elevation: 19 },
  main: { flex: 1, backgroundColor: FIXED.scrim, justifyContent: 'flex-end', padding: 16 },
  card: { borderRadius: RADII.notice, padding: 18 },
  dots: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  title: { fontSize: 17, fontWeight: '800' },
  text: { fontSize: 14, lineHeight: 20, marginTop: 6 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 },
  skip: { minHeight: 40, minWidth: 48, justifyContent: 'center' },
  skipText: { fontSize: 14, fontWeight: '600' },
});

export const keyboardAwareContainerStyles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  defaultScrollContent: {
    flexGrow: 1,
    paddingBottom: 40,
  },
});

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

export const hubSearchPanelStyles = StyleSheet.create({
  bottomSearchTrigger: {
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 8,
    borderRadius: RADII.notice,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    elevation: 3,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  searchIconBubble: {
    width: 36,
    height: 36,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchTriggerTextWrap: {
    flex: 1,
  },
  searchTriggerTitle: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  searchTriggerSub: {
    fontSize: 12,
    marginTop: 2,
  },
  searchShortcutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  searchShortcutText: {
    fontSize: 11,
    fontWeight: '800',
  },
  activePanelContainer: {
    flex: 1,
  },
  topSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  topSearchInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: RADII.notice,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  topSearchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    padding: 0,
  },
  clearBtn: {
    padding: 4,
  },
  cancelSearchBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  cancelSearchText: {
    fontSize: 14,
    fontWeight: '800',
  },
  categoryScrollWrap: {
    height: 46,
    flexGrow: 0,
    flexShrink: 0,
    justifyContent: 'center',
    marginVertical: 4,
  },
  categoryScrollView: {
    flexGrow: 0,
    height: 38,
  },
  categoryChipsContainer: {
    paddingHorizontal: 14,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADII.notice,
    borderWidth: 1,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryChipText: {
    fontSize: 12,
  },
  resultsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 4,
    marginBottom: 8,
  },
  resultsCountText: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  resetSearchText: {
    fontSize: 12,
    fontWeight: '800',
  },
  resultsScrollView: {
    flex: 1,
  },
  resultsContentContainer: {
    paddingHorizontal: 14,
    paddingBottom: 28,
    gap: 10,
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.notice,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  resultIconWrap: {
    width: 40,
    height: 40,
    borderRadius: RADII.notice,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultMainContent: {
    flex: 1,
  },
  breadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  breadcrumbText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.1,
    flex: 1,
    marginRight: 8,
  },
  resultTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  resultDesc: {
    fontSize: 12,
    marginTop: 3,
    lineHeight: 16,
  },
  resultArrowWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyResultsWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
});

export const storeAssistantStyles = StyleSheet.create({
  container: { gap: 14 },
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  note: { fontSize: 13, lineHeight: 19 },
  small: { fontSize: 12, lineHeight: 16 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { borderRadius: RADII.notice, padding: 14 },
  question: { alignSelf: 'flex-end', maxWidth: '85%', borderRadius: RADII.notice, paddingHorizontal: 14, paddingVertical: 9 },
  answerText: { fontSize: 14, lineHeight: 21 },
  line: { fontSize: 13, lineHeight: 20, marginTop: 2 },
  confirmBtn: { minHeight: 36, paddingHorizontal: 18, paddingVertical: 8, borderRadius: RADII.notice, justifyContent: 'center' },
  confirmText: { fontSize: 13, fontWeight: '700' },
  option: { borderRadius: RADII.notice, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44, justifyContent: 'center' },
  optionLabel: { fontSize: 14, fontWeight: '600' },
  nameInput: { borderWidth: 1, borderRadius: RADII.notice, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14 },
  iconBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  footer: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 10, gap: 6 },
  inputBox: { borderWidth: 1, borderRadius: RADII.notice, padding: 6 },
  input: { fontSize: 15, paddingHorizontal: 10, paddingVertical: 8 },
  slashBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, borderRadius: RADII.notice, paddingHorizontal: 14 },
  slashText: { fontSize: 16, fontWeight: '800' },
  plusMenu: { borderRadius: RADII.notice, paddingVertical: 4 },
  plusOption: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46, paddingHorizontal: 14 },
  chip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, borderRadius: RADII.notice, paddingLeft: 8, marginBottom: 2 },
  thumb: { width: 40, height: 40, borderRadius: RADII.field, marginVertical: 6 },
  sentPhoto: { width: 160, height: 160, borderRadius: RADII.field, marginVertical: 4 },
  roundBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  disclaimer: { fontSize: 12, lineHeight: 16, textAlign: 'center' },
});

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
  headerAvatarBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarText: {
    fontSize: 13,
    fontWeight: '800',
  },
  content: {
    flex: 1,
  },
  hubScroll: {
    padding: 16,
    paddingBottom: 32,
  },
  hubHeaderSection: {
    marginBottom: 16,
  },
  hubMainTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  hubMainSub: {
    fontSize: 13,
    marginTop: 4,
  },
  assistantCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: RADII.notice,
    padding: 14,
    marginBottom: 12,
  },
  hubGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  hubGridCard: {
    flexBasis: '46%',
    flexGrow: 1,
    minWidth: 148,
    borderRadius: RADII.notice,
    padding: 14,
    justifyContent: 'space-between',
    minHeight: 140,
  },
  hubCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  hubIconBadge: {
    width: 40,
    height: 40,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubCardTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    marginBottom: 4,
  },
  hubCardDesc: {
    fontSize: 12,
    lineHeight: 16,
    flex: 1,
  },
  subRouteBar: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderBottomWidth: 1,
    gap: 10,
  },
  backArrowBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subRouteTitle: {
    fontSize: 16,
    fontWeight: '800',
    flex: 1,
  },
  drawerUserSection: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  drawerAvatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 8,
  },
  drawerAvatarText: {
    fontSize: 22,
    fontWeight: '800',
  },
  drawerOnlineDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    borderWidth: 2,
    borderColor: FIXED.white,
  },
  drawerUserName: {
    fontSize: 16,
    fontWeight: '800',
  },
  drawerUserEmail: {
    fontSize: 12,
    marginTop: 2,
  },
  drawerDivider: {
    height: 1,
    marginVertical: 12,
  },
  drawerNavList: {
    gap: 8,
  },
  drawerNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: RADII.notice,
    gap: 12,
  },
  actionIconWrap: {
    width: 36,
    height: 36,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerNavText: {
    fontSize: 14,
    fontWeight: '700',
  },
  drawerNavSub: {
    fontSize: 12,
    marginTop: 2,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: RADII.field,
    gap: 8,
  },
  logoutBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
});

export const accountingStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  summaryCard: {
    padding: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardHeaderTitle: {
    ...eyebrow,
  },
  cardSubTitle: {
    fontSize: 11,
    marginTop: 2,
    marginBottom: 12,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 4,
  },
  metricLabel: {
    fontSize: 13,
  },
  metricVal: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  divider: {
    height: 1,
    marginVertical: 8,
  },
  netPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  netPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  sectionCard: {
    padding: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  sectionSub: {
    fontSize: 12,
    marginTop: 2,
  },
  gstMetricBox: {
    flexDirection: 'row',
    borderRadius: RADII.field,
    paddingVertical: 10,
    paddingHorizontal: 8,
    marginTop: 4,
  },
  gstCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  gstColDivider: {
    width: 1,
    height: '100%',
  },
  gstColLabel: {
    ...eyebrow,
    textAlign: 'center',
  },
  gstColVal: {
    fontSize: 13,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 14,
  },
  expRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  expNotes: {
    fontSize: 13,
    fontWeight: '700',
  },
  expDate: {
    fontSize: 11,
  },
  receiptTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  receiptTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  expAmount: {
    fontSize: 14,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6,
  },
  receiptPickerBox: {
    borderWidth: 1,
    borderRadius: RADII.field,
    padding: 10,
    marginBottom: 12,
  },
  receiptPromptContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  receiptPromptText: {
    fontSize: 13,
    fontWeight: '700',
  },
  receiptPreviewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  receiptThumb: {
    width: 44,
    height: 44,
    borderRadius: 6,
  },
  receiptAttachTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  receiptAttachSub: {
    fontSize: 11,
    marginTop: 1,
  },
  hsnCard: {
    padding: 12,
    borderRadius: RADII.field,
    marginBottom: 8,
  },
  hsnTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  hsnCode: {
    fontSize: 13,
    fontWeight: '800',
  },
  hsnTaxable: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  hsnTaxRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 6,
  },
  hsnTaxItem: {
    fontSize: 12,
    fontFamily: 'monospace',
  },
  hsnTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 6,
  },
});

export const accountStyles = StyleSheet.create({
  note: { fontSize: 13, lineHeight: 18, marginBottom: 14 },
  bioInput: { minHeight: 72, textAlignVertical: 'top' },
});

export const analyticsStyles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  headerRow: {
    gap: 10,
    marginBottom: 4,
  },
  headerTitle: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  headerSub: { fontSize: 12, marginTop: 2 },
  dashCard: { padding: 16 },
  dashCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  dashCardTitle: {
    ...eyebrow,
  },
  dashRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3.5,
  },
  dashLabel: { flexShrink: 1, marginRight: 8, fontSize: 13, fontFamily: 'monospace' },
  dashVal: { fontSize: 13, fontWeight: '700', fontFamily: 'monospace' },
  dashDivider: { height: 1, marginVertical: 8 },
  sectionHeading: {
    ...eyebrow,
    marginTop: 4,
    marginBottom: 2,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  actionCard: {
    flexBasis: '46%',
    flexGrow: 1,
    minWidth: 144,
    borderRadius: RADII.notice,
    padding: 14,
    gap: 4,
  },
  actionIconWrap: {
    width: 36,
    height: 36,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  actionTitle: { fontSize: 13.5, fontWeight: '700' },
  actionSub: { fontSize: 12, marginTop: 2 },
});

export const billingStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerContainer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 6,
    height: 44,
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '500',
  },
  searchClearBtn: {
    padding: 6,
    marginRight: 4,
  },
  cameraTriggerBtn: {
    width: 40,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelSegmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  channelBtn: {
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.field,
    justifyContent: 'center',
  },
  channelBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  scrollBody: {
    padding: 14,
    paddingBottom: 24,
    gap: 14,
  },
  searchMatchesCard: {
    padding: 14,
    borderRadius: RADII.notice,
    borderWidth: 1,
  },
  searchResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  searchItemImgBox: {
    width: 36,
    height: 36,
    borderRadius: RADII.field,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  searchItemImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  searchItemName: {
    fontSize: 14,
    fontWeight: '700',
  },
  searchItemMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  searchItemPrice: {
    fontSize: 14,
    fontWeight: '800',
    marginRight: 8,
  },
  addBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  addBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  cardContainer: {
    padding: 14,
    borderRadius: RADII.notice,
  },
  sectionHeading: {
    ...eyebrow,
    marginBottom: 10,
  },
  customerSegmentWrapper: {
    flexDirection: 'row',
    gap: 8,
  },
  customerSegmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADII.field,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerSegmentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  customerInfoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: RADII.field,
    borderWidth: 1,
    marginTop: 10,
  },
  customerActiveName: {
    fontSize: 13,
    fontWeight: '800',
  },
  customerActiveSub: {
    fontSize: 11,
    marginTop: 1,
  },
  customerDebtBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  debtBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  debtBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  customerClearIconBtn: {
    padding: 4,
  },
  fastMovingHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  fastMovingSubText: {
    fontSize: 11,
    fontWeight: '600',
  },
  fastMovingGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  fastMovingCard: {
    flexBasis: '46%',
    flexGrow: 1,
    minWidth: 140,
    padding: 12,
    borderRadius: RADII.field,
    justifyContent: 'space-between',
    minHeight: 94,
  },
  fastMovingTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  fastMovingImgBox: {
    width: 36,
    height: 36,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  fastMovingImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  fastMovingItemName: {
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 17,
    flex: 1,
  },
  fastMovingSku: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 3,
  },
  fastMovingBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 8,
  },
  fastMovingPrice: {
    fontSize: 14,
    fontWeight: '800',
  },
  lowStockBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  amberDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  lowStockText: {
    fontSize: 11,
    fontWeight: '800',
  },
  cartHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  clearCartText: {
    fontSize: 12,
    fontWeight: '700',
  },
  cartRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  cartThumbWrap: {
    width: 36,
    height: 36,
    borderRadius: RADII.field,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginRight: 10,
  },
  cartThumbImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  cartRowBody: {
    flex: 1,
    gap: 8,
  },
  cartRowLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cartRowInfo: {
    flex: 1,
    paddingRight: 6,
  },
  cartRowName: {
    fontSize: 13,
    fontWeight: '700',
  },
  cartRowUnitPrice: {
    fontSize: 11,
    marginTop: 2,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepperSquareBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnText: {
    fontSize: 18,
    fontWeight: '800',
  },
  stepperQtyText: {
    fontSize: 16,
    fontWeight: '800',
    minWidth: 32,
    textAlign: 'center',
  },
  cartRowLineTotal: {
    fontSize: 14,
    fontWeight: '800',
    minWidth: 60,
    textAlign: 'right',
  },
  trashBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  discountBarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 6,
  },
  discountLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  discountInputBox: {
    minWidth: 96,
    minHeight: 42,
    borderRadius: RADII.field,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'right',
  },
  footerContainer: {
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
  },
  footerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  footerTaxText: {
    fontSize: 11,
    fontWeight: '600',
  },
  footerDividerText: {
    fontSize: 11,
  },
  footerBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerTotalsLeft: {
    justifyContent: 'center',
  },
  footerTotalQty: {
    fontSize: 11,
    fontWeight: '600',
  },
  footerTotalAmount: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  primaryChargeButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryChargeButtonText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  modalBody: {
    paddingVertical: 4,
  },
  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    height: 40,
    borderRadius: RADII.field,
    borderWidth: 1,
    marginBottom: 10,
  },
  modalSearchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
  },
  customerModalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  custModalName: {
    fontSize: 14,
    fontWeight: '700',
  },
  custModalPhone: {
    fontSize: 12,
    marginTop: 2,
  },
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
  tenderTotalAmountDisplay: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 14,
  },
  tenderModesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  tenderChip: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 62,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: RADII.field,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tenderChipText: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '800',
  },
  splitTenderBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  splitTenderHeading: {
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 8,
  },
  splitInputColumns: {
    marginTop: 8,
  },
  splitBalanceIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  splitBalanceText: {
    fontSize: 12,
    fontWeight: '600',
  },
  balancedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  balancedBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  unbalancedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  unbalancedBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  receiptModalContainer: {
    paddingVertical: 4,
  },
  receiptHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  receiptTradeName: {
    fontSize: 16,
    fontWeight: '800',
  },
  receiptMetaText: {
    fontSize: 12,
    marginTop: 2,
  },
  printStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  printStatusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  receiptDivider: {
    height: 1,
    marginVertical: 10,
  },
  receiptInvNumber: {
    fontSize: 14,
    fontWeight: '800',
  },
  receiptItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 4,
  },
  receiptItemTitle: {
    fontSize: 13,
  },
  receiptItemTotal: {
    fontSize: 13,
    fontWeight: '700',
  },
  receiptSummaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 3,
  },
  receiptTotalLabel: {
    fontSize: 15,
    fontWeight: '800',
  },
  receiptTotalVal: {
    fontSize: 16,
    fontWeight: '800',
  },
  receiptActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  ghostActionButton: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: RADII.field,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  solidActionButton: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  solidActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
});

export const cashRegisterStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  moduleHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  moduleTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  noShiftCard: {
    padding: 24,
    alignItems: 'center',
  },
  noShiftTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 12,
  },
  noShiftSub: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  cashCard: {
    padding: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cashCardTitle: {
    ...eyebrow,
  },
  cardHeaderTime: {
    fontSize: 11,
    fontWeight: '600',
  },
  cashRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 3,
  },
  cashLabel: {
    fontSize: 13,
    fontFamily: 'monospace',
  },
  cashVal: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  cashDivider: {
    height: 1,
    marginVertical: 10,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: RADII.notice,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  closeShiftBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: RADII.notice,
    borderWidth: 1,
  },
  actionBtnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  actionDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  actionBtnSub: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  txnsCard: {
    padding: 14,
  },
  txnsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  txnsTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 16,
  },
  txnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  typeIconWrap: {
    width: 32,
    height: 32,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txnCategory: {
    fontSize: 13,
    fontWeight: '700',
  },
  txnDesc: {
    fontSize: 11,
    marginTop: 1,
  },
  txnAmount: {
    fontSize: 14,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  txnTime: {
    fontSize: 11,
    marginTop: 2,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  categoryPills: {
    gap: 6,
    marginBottom: 12,
  },
  catChip: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  reconcileSummaryBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: RADII.notice,
    borderWidth: 1,
    marginBottom: 10,
  },
  summaryCol: {
    flex: 1,
    gap: 2,
  },
  summaryLabel: {
    ...eyebrow,
  },
  summaryVal: {
    fontSize: 15,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  varianceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: RADII.field,
    borderWidth: 1,
    marginBottom: 14,
  },
  varianceText: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  denomSectionHeader: {
    ...eyebrow,
    marginBottom: 8,
    marginTop: 4,
  },
  denomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  denomPill: {
    width: 68,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
  },
  denomLabel: {
    fontSize: 12,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  multiplySymbol: {
    fontSize: 13,
    fontWeight: '700',
  },
  denomInput: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderRadius: RADII.field,
    paddingHorizontal: 10,
    fontSize: 15,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  equalsSymbol: {
    fontSize: 13,
    fontWeight: '700',
  },
  denomSubtotal: {
    width: 80,
    textAlign: 'right',
    fontSize: 14,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
});

export const customersStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  card: {
    padding: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  name: {
    fontSize: 15,
    fontWeight: '800',
  },
  meta: {
    fontSize: 12,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 10,
    borderRadius: RADII.field,
    marginVertical: 8,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  statVal: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
    textAlign: 'center',
  },
  quickKhataActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 6,
  },
  actionBtn: {
    flexGrow: 1,
    flexBasis: '45%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: RADII.field,
    borderWidth: 1,
    gap: 4,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 6,
  },
  gstText: {
    fontSize: 12,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6,
  },
  tierRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  tierChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statementRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  statementDate: {
    fontSize: 11,
    marginBottom: 2,
  },
  statementNotes: {
    fontSize: 13,
    fontWeight: '700',
  },
  statementAmount: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 2,
  },
});

export const inventoryStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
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
    fontSize: 18,
    fontWeight: '700',
  },
  cameraCloseBtn: {
    padding: 8,
  },
  scannerOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerTargetBox: {
    width: 260,
    height: 160,
    position: 'relative',
  },
  targetCorner: {
    position: 'absolute',
    width: 24,
    height: 24,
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
    fontWeight: '600',
    marginTop: 24,
    backgroundColor: FIXED.photoLabel,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.field,
  },
});

export const invoicesStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  metricsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 8,
  },
  metricCard: {
    flex: 1,
    padding: 10,
    alignItems: 'center',
  },
  metricLabel: {
    ...eyebrow,
  },
  metricVal: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  metricSub: {
    fontSize: 11,
    marginTop: 2,
  },
  filterBar: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: RADII.field,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
  pillsScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  pillBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.notice,
    backgroundColor: 'transparent',
  },
  pillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 12,
  },
  invoiceCard: {
    padding: 14,
    gap: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  invNumberCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  invoiceNumText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  cardMidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customerCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  customerName: {
    fontSize: 13,
    fontWeight: '700',
  },
  customerPhone: {
    fontSize: 12,
  },
  invoiceDate: {
    fontSize: 12,
  },
  itemsSummary: {
    fontSize: 12,
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 2,
  },
  totalLabel: {
    ...eyebrow,
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 1,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniActionBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewReceiptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    minHeight: 40,
    borderRadius: RADII.field,
    gap: 4,
  },
  viewReceiptText: {
    fontSize: 13,
    fontWeight: '800',
  },
  modalBody: {
    gap: 14,
    paddingBottom: 10,
  },
  receiptStoreBlock: {
    alignItems: 'center',
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 2,
  },
  receiptTradeName: {
    fontSize: 18,
    fontWeight: '800',
  },
  receiptMeta: {
    fontSize: 12,
  },
  receiptGstText: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  receiptGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: RADII.field,
    borderWidth: 1,
    padding: 10,
    gap: 10,
  },
  gridCol: {
    width: '48%',
  },
  gridLabel: {
    ...eyebrow,
  },
  gridVal: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  itemsTableSection: {
    width: '100%',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    paddingBottom: 6,
    borderBottomWidth: 1,
  },
  thText: {
    ...eyebrow,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  tableItemName: {
    fontSize: 13,
    fontWeight: '700',
  },
  tableItemSku: {
    fontSize: 11,
  },
  tableItemQty: {
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '600',
  },
  tableItemRate: {
    fontSize: 12,
    textAlign: 'right',
  },
  tableItemTotal: {
    fontSize: 13,
    textAlign: 'right',
    fontWeight: '800',
  },
  breakdownCard: {
    borderRadius: RADII.field,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  breakdownLabel: {
    fontSize: 12,
  },
  breakdownVal: {
    fontSize: 13,
    fontWeight: '700',
  },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 8,
    marginTop: 4,
  },
  grandTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
  },
  grandTotalVal: {
    fontSize: 18,
    fontWeight: '800',
  },
  tenderMethodNote: {
    fontSize: 11,
    marginTop: 4,
  },
  modalActionButtons: {
    gap: 8,
    marginTop: 4,
  },
  modalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderRadius: RADII.field,
    gap: 8,
  },
  modalBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});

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

export const loginStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 36,
    paddingBottom: 32,
  },
  heroContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  textContainer: {
    alignItems: 'center',
    paddingHorizontal: 12,
    marginTop: 28,
  },
  slideDescription: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    fontWeight: '400',
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    gap: 6,
  },
  dot: {
    borderRadius: 3,
  },
  buttonSection: {
    width: '100%',
    marginTop: 36,
    gap: 12,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  secondaryBtn: {
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  trustText: {
    fontSize: 12,
    textAlign: 'center',
  },
  infoLinkBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  infoLinkText: {
    fontSize: 14,
    fontWeight: '600',
  },
  modalBody: {
    paddingVertical: 4,
  },
  modalSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
  },
  formGroup: {
    marginBottom: 12,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  formInput: {
    borderWidth: 1,
    borderRadius: RADII.notice,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },
  passwordWrap: {
    justifyContent: 'center',
  },
  passwordInput: {
    paddingRight: 48,
  },
  passwordToggle: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoHeading: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 4,
  },
  infoParagraph: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
});

export const payrollStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  dateStepperCard: {
    padding: 12,
    gap: 10,
  },
  stepperTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepperTitle: {
    fontSize: 13,
  },
  snapTodayBtn: {
    minHeight: 36,
    paddingVertical: 6,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  snapTodayText: {
    fontSize: 12,
    fontWeight: '700',
  },
  rosterList: {
    gap: 12,
  },
  emptyCard: {
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
  },
  staffCard: {
    padding: 14,
    gap: 10,
  },
  staffCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  staffName: {
    fontSize: 15,
    fontWeight: '800',
  },
  staffRole: {
    fontSize: 12,
  },
  editIconBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  statsBox: {
    borderRadius: RADII.field,
    padding: 10,
    gap: 8,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statCol: {
    flex: 1,
    gap: 2,
  },
  statColLabel: {
    ...eyebrow,
  },
  statColVal: {
    fontSize: 13,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  statDivider: {
    width: 1,
    height: 24,
    marginHorizontal: 8,
  },
  statsDividerHorizontal: {
    height: 1,
    width: '100%',
  },
  actionSection: {
    gap: 6,
  },
  attendanceSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  attendanceButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  attBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.field,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  attBtnText: {
    fontSize: 12,
  },
  cardActionRow: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 10,
  },
  outlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  outlineBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  settleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  settleBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  typeChip: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: RADII.field,
    marginTop: 8,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  settleSummaryCard: {
    borderRadius: RADII.field,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
    gap: 4,
  },
  settleSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  settleSummaryLabel: {
    fontSize: 12,
  },
  settleSummaryVal: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  settleSummaryDivider: {
    height: 1,
    marginVertical: 4,
  },
});

export const pOSStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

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

export const settingsStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 90,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 16,
  },
  sectionCard: {
    padding: 0,
    marginBottom: 12,
    overflow: 'hidden',
  },
  card: {
    borderRadius: RADII.notice,
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  cardSubtitle: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 18,
  },
  segmentedRow: {
    flexDirection: 'row',
    borderRadius: RADII.notice,
    borderWidth: 1,
    padding: 4,
    gap: 6,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  accordionIconWrap: {
    width: 36,
    height: 36,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accordionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  accordionSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  accordionBody: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  sectionSubtitle: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
  subHeader: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADII.notice,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  pillBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  pillBtnText: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  monoInputWrap: {
    borderRadius: RADII.field,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
  },
  monoInput: {
    fontSize: 13,
    fontFamily: 'monospace',
    letterSpacing: 1.1,
    padding: 0,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  switchDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.field,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldWrap: {
    marginBottom: 10,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  modelCard: {
    padding: 12,
    borderRadius: RADII.notice,
    marginBottom: 8,
  },
  modelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modelTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  rowInputs: {
    flexDirection: 'row',
  },
  integrationCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: RADII.notice,
    marginBottom: 8,
  },
  integrationIcon: {
    width: 36,
    height: 36,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  integrationTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  integrationDesc: {
    fontSize: 11,
    marginTop: 3,
    lineHeight: 16,
  },
  previewScroll: {
    maxHeight: 380,
  },
  receiptPaper: {
    padding: 14,
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  receiptMonoText: {
    fontFamily: 'monospace',
    fontSize: 11,
    lineHeight: 15,
    color: FIXED.ink,
  },
  moduleToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: RADII.notice,
    borderWidth: 1,
    marginBottom: 8,
  },
  moduleToggleIcon: {
    width: 32,
    height: 32,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export const suppliersStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  card: {
    padding: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  name: {
    fontSize: 15,
    fontWeight: '800',
  },
  company: {
    fontSize: 12,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 10,
    borderRadius: RADII.field,
    marginVertical: 8,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  statVal: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
    textAlign: 'center',
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 6,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: RADII.field,
    borderWidth: 1,
    gap: 4,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  metaRow: {
    flexDirection: 'row',
    gap: 16,
    marginVertical: 4,
  },
  metaText: {
    fontSize: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 8,
    marginTop: 6,
  },
  itemCount: {
    fontSize: 12,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6,
  },
  tierRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  tierChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statementRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderRadius: RADII.field,
    borderWidth: 1,
  },
  statementDate: {
    fontSize: 11,
    marginBottom: 2,
  },
  statementNotes: {
    fontSize: 13,
    fontWeight: '700',
  },
  statementAmount: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 2,
  },
});

export const appStyles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: darkColors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: '700',
    color: darkColors.text,
  },
  loadingSub: {
    marginTop: 6,
    fontSize: 12,
    color: darkColors.textSecondary,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: darkColors.danger,
    marginBottom: 8,
  },
  errorSub: {
    fontSize: 13,
    color: darkColors.textSecondary,
    textAlign: 'center',
  },
});
