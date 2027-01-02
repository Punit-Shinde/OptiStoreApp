import {
  type Animated,
  Appearance,
  type ImageStyle,
  Platform,
  StyleSheet,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

/**
 * The one place for OptiStore's look: fonts, sizes, colours, corners, shadows and shared styles.
 * Screens read it through useStyles(). Do not add inline styles or typed-in colours elsewhere:
 * `npm run check:styles` fails when a file gains one.
 */

export type ThemeMode = 'light' | 'dark' | 'system';

/** Status colours, five shades each. */
export const PALETTE = {
  success: { lighter: '#D3FCD2', light: '#77ED8B', main: '#22C55E', dark: '#118D57', darker: '#065E49' },
  warning: { lighter: '#FFF5CC', light: '#FFD666', main: '#FFAB00', dark: '#B76E00', darker: '#7A4100' },
  error: { lighter: '#FFE9D5', light: '#FFAC82', main: '#FF5630', dark: '#B71D18', darker: '#7A0916' },
  info: { lighter: '#CCF6F4', light: '#5CE1E6', main: '#14B5C0', dark: '#149BA6', darker: '#1F7177' },
} as const;

/** Colours that stay the same in light and dark mode. */
export const FIXED = {
  white: '#FFFFFF',
  black: '#000000',
  ink: '#09090B',
  /** Behind popups */
  scrim: 'rgba(0, 0, 0, 0.6)',
  /** Labels on top of a photo or the camera */
  photoLabel: 'rgba(0, 0, 0, 0.6)',
  /** Behind a photo that does not fill its box */
  photoBackdrop: '#121212',
  paperBorder: '#E4E4E7',
} as const;

/** Size of the three bottom buttons */
export const CORNER_BUTTON = 56;
/** Empty space a page leaves at its end, so its last row scrolls clear of the corner buttons */
export const NAV_CLEARANCE = 88;
/** Width of the waves around the assistant button while it listens */
export const VOICE_WAVES = 132;
/** The border around the account picture in the header */
export const AVATAR_RING = 48;
// Leave room for labels below each icon and padding inside both circles.
const FAN = { rings: [82, 156], edge: 38, item: 68, outerClearance: 12 };

/** Lift the ends of the outer arc on narrow screens so the full touch targets fit. */
export const outerFanAngle = (width: number) => {
  const reach = Math.max(0, (width - FAN.item) / 2 - 4);
  return Math.max(10, (Math.acos(Math.min(1, reach / FAN.rings[1])) * 180) / Math.PI);
};

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  /** Raised box inside a surface: white in light mode, a lighter grey in dark mode */
  raised: string;
  raisedStrong: string;
  /** Plain buttons, as opposed to the solid main ones */
  button: string;
  /** Neutral fill for round controls and dots */
  control: string;
  card: string;
  cardBorder: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  primary: string;
  /** Fill of solid buttons. In dark mode `primary` is a paler shade made for text and icons */
  primaryFill: string;
  primaryLight: string;
  /** Outline of the card at the top of a page */
  primaryBorder: string;
  /** The moving border and waves of the assistant button, in the logo's colours */
  ringAssistant: string[];
  /** Icon of the assistant button, and its fill while it listens. Both are logo colours. */
  assistantIcon: string;
  assistantFill: string;
  primaryDark: string;
  /** Text and icons on primaryFill */
  onPrimary: string;
  /** Text and icons on a solid status colour */
  onStatus: string;
  accent: string;
  success: string;
  successLight: string;
  warning: string;
  warningLight: string;
  danger: string;
  dangerLight: string;
  info: string;
  infoLight: string;
  border: string;
  divider: string;
  inputBg: string;
  inputBorder: string;
  /** Outline of a form field, stronger than inputBorder so the field shows on a card */
  fieldOutline: string;
  /** Chart series, always in this order. Checked for colour blindness and contrast on `card` */
  chart1: string;
  chart2: string;
  chart3: string;
  /** The earlier period a chart is compared with */
  chartPast: string;
  tabBarBg: string;
  tabBarBorder: string;
  statusBarStyle: 'light-content' | 'dark-content';
}

/** Blue, violet, purple and light purple, taken from the logo */
const LOGO_COLORS = ['#6462F2', '#6A2CD9', '#A759F8', '#C297FC'];

export const lightColors: ThemeColors = {
  background: '#FDFCFF',
  surface: '#FFFFFF',
  surfaceElevated: '#F7F4FD',
  raised: '#F7F4FD',
  raisedStrong: '#EEE8FB',
  button: '#FFFFFF',
  control: '#EAE2FA',
  card: '#FFFFFF',
  cardBorder: '#EAE2FA',
  text: '#14161A',
  textSecondary: '#525966',
  textTertiary: '#646C7B',
  primary: '#6A2CD9',
  primaryFill: '#6A2CD9',
  primaryLight: '#F0E8FE',
  primaryBorder: '#D5C2F7',
  ringAssistant: LOGO_COLORS,
  assistantIcon: '#6A2CD9',
  assistantFill: '#6A2CD9',
  primaryDark: '#5420B0',
  onPrimary: '#FFFFFF',
  onStatus: '#FFFFFF',
  accent: '#EAE2FA',
  // The darker shades: `dark` is too pale for small text on our greys (below 4.5:1), except red
  success: PALETTE.success.darker,
  successLight: PALETTE.success.lighter,
  warning: PALETTE.warning.darker,
  warningLight: PALETTE.warning.lighter,
  danger: PALETTE.error.dark,
  dangerLight: PALETTE.error.lighter,
  info: PALETTE.info.darker,
  infoLight: PALETTE.info.lighter,
  border: '#E7DEFA',
  divider: '#EEE8FB',
  inputBg: '#F7F4FD',
  inputBorder: '#DFD3F8',
  fieldOutline: '#868D9A',
  chart1: '#6A2CD9',
  chart2: '#C77700',
  chart3: '#00938F',
  chartPast: '#8E8E98',
  tabBarBg: '#FFFFFF',
  tabBarBorder: '#E7DEFA',
  statusBarStyle: 'dark-content',
};

export const darkColors: ThemeColors = {
  background: '#1E182C',
  surface: '#100C17',
  surfaceElevated: '#2B223F',
  raised: '#2B223F',
  raisedStrong: '#3A2D54',
  button: '#2B223F',
  control: '#3A2D54',
  card: '#100C17',
  cardBorder: '#322749',
  text: '#F1F2F5',
  textSecondary: '#A9AFBB',
  textTertiary: '#8B92A0',
  primary: '#C297FC',
  primaryFill: '#6A2CD9',
  primaryLight: '#2F1F52',
  primaryBorder: '#5B3F94',
  ringAssistant: LOGO_COLORS,
  assistantIcon: '#C297FC',
  assistantFill: '#6A2CD9',
  primaryDark: '#5420B0',
  onPrimary: '#FFFFFF',
  onStatus: FIXED.ink,
  accent: '#2B223F',
  success: PALETTE.success.main,
  successLight: '#16301F',
  warning: PALETTE.warning.main,
  warningLight: '#352A12',
  danger: PALETTE.error.main,
  dangerLight: '#3A201B',
  info: PALETTE.info.main,
  infoLight: '#14302F',
  border: '#3A2D54',
  divider: '#322749',
  inputBg: '#2B223F',
  inputBorder: '#473867',
  fieldOutline: '#6B7280',
  chart1: '#A759F8',
  chart2: '#C77700',
  chart3: '#00A09B',
  chartPast: '#85858F',
  tabBarBg: '#100C17',
  tabBarBorder: '#322749',
  statusBarStyle: 'light-content',
};

export function getThemeColors(mode: ThemeMode): ThemeColors {
  const scheme = mode === 'system' ? Appearance.getColorScheme() : mode;
  return scheme === 'dark' ? darkColors : lightColors;
}

/** Public Sans has one file per weight. ui/Text picks the file from fontWeight. */
export const FONT = {
  regular: 'PublicSans_400Regular',
  semiBold: 'PublicSans_600SemiBold',
  bold: 'PublicSans_700Bold',
  extraBold: 'PublicSans_800ExtraBold',
} as const;

export function fontForWeight(weight: TextStyle['fontWeight']): string {
  if (weight === 'bold') return FONT.bold;
  const w = Number(weight) || 400;
  if (w >= 800) return FONT.extraBold;
  if (w >= 700) return FONT.bold;
  return w >= 500 ? FONT.semiBold : FONT.regular;
}

export const TYPE = {
  h3: { fontWeight: '700', fontSize: 24, lineHeight: 36 },
  h4: { fontWeight: '700', fontSize: 20, lineHeight: 30 },
  h5: { fontWeight: '700', fontSize: 18, lineHeight: 27 },
  h6: { fontWeight: '600', fontSize: 17, lineHeight: 26 },
  subtitle1: { fontWeight: '600', fontSize: 16, lineHeight: 24 },
  subtitle2: { fontWeight: '600', fontSize: 14, lineHeight: 22 },
  body1: { fontWeight: '400', fontSize: 16, lineHeight: 24 },
  body2: { fontWeight: '400', fontSize: 14, lineHeight: 22 },
  caption: { fontWeight: '400', fontSize: 12, lineHeight: 18 },
  button: { fontWeight: '700', fontSize: 14, lineHeight: 24 },
} as const satisfies Record<string, TextStyle>;

/** The one small-caps label style, above every value or section. */
export const eyebrow: TextStyle = {
  fontSize: 12,
  fontWeight: '700',
  letterSpacing: 0.6,
  textTransform: 'uppercase',
};

/** field: inputs and buttons. notice: alerts and inner boxes. card: cards and popups. */
export const RADII = { field: 10, notice: 16, card: 22, pill: 999 } as const;

/** Standard touch-target expansion for small inline icons. */
export const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 } as const;

// Dark mode shows depth with lighter greys, so its shadows are plain black and only sit behind popups
const shadow = (isDark: boolean, y: number, opacity: number, radius: number, elevation: number): ViewStyle => ({
  shadowColor: isDark ? '#000000' : '#919EAB',
  shadowOffset: { width: 0, height: y },
  shadowOpacity: isDark ? 0.4 : opacity,
  shadowRadius: radius,
  elevation,
});

function createStyles(c: ThemeColors) {
  const isDark = c.statusBarStyle === 'light-content';
  return StyleSheet.create({
    shadowCard: isDark ? {} : shadow(false, 2, 0.12, 8, 1),
    shadowDropdown: shadow(isDark, 12, 0.2, 22, 8),
    shadowDialog: shadow(isDark, 20, 0.24, 36, 12),

    textSuccess: { color: c.success },
    textWarning: { color: c.warning },
    textDanger: { color: c.danger },
    textOnPrimary: { color: c.onPrimary },
    textOnStatus: { color: c.onStatus },

    fillSuccess: { backgroundColor: c.success },
    fillWarning: { backgroundColor: c.warning },
    fillDanger: { backgroundColor: c.danger },
    softSuccess: { backgroundColor: c.successLight },
    softWarning: { backgroundColor: c.warningLight },
    softDanger: { backgroundColor: c.dangerLight },

    // A tinted box with an outline in the same status colour
    noticeSuccess: { backgroundColor: c.successLight, borderColor: c.success },
    noticeWarning: { backgroundColor: c.warningLight, borderColor: c.warning },
    noticeDanger: { backgroundColor: c.dangerLight, borderColor: c.danger },

    divided: { borderColor: c.divider },
    fillCamera: { backgroundColor: FIXED.black },
    receiptPaper: { backgroundColor: FIXED.white, borderColor: FIXED.paperBorder },

    row: { flexDirection: 'row', alignItems: 'center' },

    // Small building blocks, one property each. Screens add these to a layout from screens/
    alignCenter: { alignItems: 'center' },
    alignEnd: { alignItems: 'flex-end' },
    border1: { borderWidth: 1 },
    border1_5: { borderWidth: 1.5 },
    border2: { borderWidth: 2 },
    clip: { overflow: 'hidden' },
    colGap10: { columnGap: 10 },
    fillBorder: { backgroundColor: c.border },
    fillCanvas: { backgroundColor: c.background },
    /** Neutral part of a bar, dark enough to see on a card */
    fillNeutral: { backgroundColor: c.chartPast },
    fillCard: { backgroundColor: c.card },
    fillControl: { backgroundColor: c.control },
    fillElevated: { backgroundColor: c.surfaceElevated },
    fillInput: { backgroundColor: c.inputBg },
    fillButtonPlain: { backgroundColor: c.button },
    // White needs a thin border to show on a white card
    fillButton: { backgroundColor: c.button, ...(isDark ? {} : { borderWidth: 1, borderColor: c.inputBorder }) },
    fillNone: { backgroundColor: 'transparent' },
    fillPrimary: { backgroundColor: c.primaryFill },
    // The chosen option in a row of choices. Solid primary is only for the main action
    fillSelected: { backgroundColor: c.primaryLight, borderColor: c.primary },
    textSelected: { color: c.primary },
    fillRaised: { backgroundColor: c.raised },
    fillRaisedStrong: { backgroundColor: c.raisedStrong },
    fillScrim: { backgroundColor: FIXED.scrim },
    fillSurface: { backgroundColor: c.surface },
    flex1_2: { flex: 1.2 },
    flex2: { flex: 2 },
    fullHeight: { height: '100%' },
    fullWidth: { width: '100%' },
    gap2: { gap: 2 },
    gap4: { gap: 4 },
    gap6: { gap: 6 },
    gap8: { gap: 8 },
    gap10: { gap: 10 },
    gap12: { gap: 12 },
    gap14: { gap: 14 },
    gap16: { gap: 16 },
    h1: { height: 1 },
    h1_5: { height: 1.5 },
    h5: { height: 5 },
    h6: { height: 6 },
    h48: { height: 48 },
    h360: { height: 360 },
    h440: { height: 440 },
    horizontal: { flexDirection: 'row' },
    justifyCenter: { justifyContent: 'center' },
    line: { borderColor: c.border },
    lineBottom: { borderBottomColor: c.border },
    lineDanger: { borderColor: c.danger },
    lineInput: { borderColor: c.inputBorder },
    linePrimary: { borderColor: c.primary },
    lineStrong: { borderColor: c.textTertiary },
    lineSuccess: { borderColor: c.success },
    lineTop: { borderTopColor: c.border },
    lineWarning: { borderColor: c.warning },
    maxH350: { maxHeight: 350 },
    maxH380: { maxHeight: 380 },
    maxH420: { maxHeight: 420 },
    maxH460: { maxHeight: 460 },
    maxH480: { maxHeight: 480 },
    mb0: { marginBottom: 0 },
    mb2: { marginBottom: 2 },
    mb4: { marginBottom: 4 },
    mb8: { marginBottom: 8 },
    mb10: { marginBottom: 10 },
    mb12: { marginBottom: 12 },
    mb14: { marginBottom: 14 },
    mb16: { marginBottom: 16 },
    minW20: { minWidth: 20 },
    ml4: { marginLeft: 4 },
    ml6: { marginLeft: 6 },
    ml8: { marginLeft: 8 },
    ml10: { marginLeft: 10 },
    ml12: { marginLeft: 12 },
    mono: { fontFamily: 'monospace' },
    mr6: { marginRight: 6 },
    mr8: { marginRight: 8 },
    mr10: { marginRight: 10 },
    mt0: { marginTop: 0 },
    mt1: { marginTop: 1 },
    mt2: { marginTop: 2 },
    mt3: { marginTop: 3 },
    mt4: { marginTop: 4 },
    mt6: { marginTop: 6 },
    mt8: { marginTop: 8 },
    mt10: { marginTop: 10 },
    mt12: { marginTop: 12 },
    mt14: { marginTop: 14 },
    mt16: { marginTop: 16 },
    mt18: { marginTop: 18 },
    mt20: { marginTop: 20 },
    mv4: { marginVertical: 4 },
    mv8: { marginVertical: 8 },
    mv14: { marginVertical: 14 },
    noOutline: { outlineStyle: 'none' } as any,
    p8: { padding: 8 },
    p14: { padding: 14 },
    p20: { padding: 20 },
    pb8: { paddingBottom: 8 },
    pv6: { paddingVertical: 6 },
    rounded: { borderRadius: RADII.notice },
    rowGap2: { rowGap: 2 },
    selfEnd: { alignSelf: 'flex-end' },
    size12: { fontSize: 12 },
    size13: { fontSize: 13 },
    size14: { fontSize: 14 },
    size16: { fontSize: 16 },
    size19: { fontSize: 19 },
    size20: { fontSize: 20 },
    softPrimary: { backgroundColor: c.primaryLight },
    text: { color: c.text },
    textCentre: { textAlign: 'center' },
    textFaint: { color: c.textTertiary },
    textPrimary: { color: c.primary },
    textRight: { textAlign: 'right' },
    w5: { width: 5 },
    w6: { width: 6 },
    weight600: { fontWeight: '600' },
    weight700: { fontWeight: '700' },
    weight800: { fontWeight: '800' },
    wrap: { flexWrap: 'wrap' },

    // Card
    card: { backgroundColor: c.card, borderWidth: 1, borderColor: c.cardBorder, borderRadius: RADII.card, padding: 16 },
    cardElevated: { backgroundColor: isDark ? c.surfaceElevated : c.card },

    // Stat card
    stat: { flex: 1, minWidth: 0 },
    statHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
    statTitle: { ...eyebrow, flexShrink: 1, color: c.textSecondary },
    statValue: { fontSize: 20, fontWeight: '800', color: c.text },
    statSubtitle: { fontSize: 12, marginTop: 4, color: c.textTertiary },

    // Form field
    field: { width: '100%', marginBottom: 12 },
    fieldInput: { backgroundColor: c.surface, fontSize: 15 },
    fieldOutline: { borderRadius: RADII.field, borderWidth: 1.2 },
    fieldError: { fontSize: 12, fontWeight: '600', marginTop: 4, color: c.danger },
    fieldHelper: { fontSize: 12, marginTop: 4, color: c.textSecondary },

    // Button
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      borderRadius: RADII.field,
      borderWidth: 1,
    },
    buttonSm: { minHeight: 36, paddingVertical: 7, paddingHorizontal: 12 },
    buttonMd: { minHeight: 46, paddingVertical: 10, paddingHorizontal: 16 },
    buttonLg: { minHeight: 52, paddingVertical: 13, paddingHorizontal: 20 },
    buttonPrimary: { backgroundColor: c.primaryFill, borderColor: c.primaryFill },
    buttonSecondary: { backgroundColor: c.button, borderColor: c.border },
    buttonOutline: { backgroundColor: 'transparent', borderColor: c.fieldOutline },
    buttonDestructive: { backgroundColor: c.danger, borderColor: c.danger },
    buttonGhost: { backgroundColor: 'transparent', borderColor: 'transparent' },
    buttonDisabled: { backgroundColor: c.border, borderColor: c.border },
    buttonText: { flexShrink: 1, fontWeight: '700', textAlign: 'center', color: c.text },
    buttonTextSm: { fontSize: 13 },
    buttonTextMd: { fontSize: 14.5 },
    buttonTextLg: { fontSize: 16 },
    buttonTextDisabled: { color: c.textSecondary },

    // Small round action button
    pill: {
      minHeight: 36,
      maxWidth: '100%',
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: RADII.pill,
      justifyContent: 'center',
      backgroundColor: c.border,
    },
    pillPrimary: { backgroundColor: c.primaryFill },
    pillText: { fontSize: 12.5, fontWeight: '700', color: c.text },
    dimmed: { opacity: 0.5 },

    // Badge
    badge: {
      alignSelf: 'flex-start',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADII.pill,
      backgroundColor: c.border,
    },
    badgeInfo: { backgroundColor: c.infoLight },
    badgeText: { fontSize: 12, fontWeight: '600', color: c.text },
    textInfo: { color: c.info },
    textMuted: { color: c.textSecondary },

    // Notice: a tinted box with an icon and a sentence
    notice: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      padding: 12,
      marginBottom: 12,
      borderRadius: RADII.notice,
    },
    noticeText: { flex: 1, fontSize: 13, lineHeight: 19 },

    // What was just done, with an Undo button
    undoNote: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 8,
      paddingLeft: 14,
      paddingRight: 8,
      borderRadius: RADII.notice,
      backgroundColor: c.raisedStrong,
    },
    undoText: { flex: 1, fontSize: 13, fontWeight: '600', color: c.text },

    // Search, filters and sorting above a list. Covers the page's side padding, so cards do not show beside it
    listTools: {
      gap: 8,
      marginHorizontal: -16,
      paddingHorizontal: 16,
      paddingVertical: 8,
      marginBottom: 4,
      backgroundColor: c.background,
    },
    searchField: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 44,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderRadius: RADII.field,
      borderColor: c.inputBorder,
      backgroundColor: c.card,
    },
    searchFieldText: { flex: 1, fontSize: 14, paddingVertical: 0, color: c.text },
    chipRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    chip: {
      minHeight: 36,
      justifyContent: 'center',
      paddingHorizontal: 14,
      borderWidth: 1,
      borderRadius: RADII.pill,
      borderColor: c.inputBorder,
      backgroundColor: c.button,
    },
    chipText: { fontSize: 13, fontWeight: '700', color: c.text },
    chipGroup: { fontSize: 12, fontWeight: '700', marginLeft: 4, color: c.textSecondary },

    // Tabs
    tabsBar: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      backgroundColor: c.surface,
    },
    tabsTrack: {
      padding: 4,
      borderRadius: RADII.pill,
      overflow: 'hidden',
      backgroundColor: isDark ? c.background : c.raisedStrong,
    },
    tabsInner: { flexGrow: 1, flexDirection: 'row', gap: 4 },
    tab: {
      flexGrow: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      minHeight: 36,
      paddingHorizontal: 12,
      borderRadius: RADII.pill,
    },
    tabActive: { backgroundColor: isDark ? c.raisedStrong : c.card },
    tabText: { fontSize: 13, fontWeight: '600', color: c.textSecondary },
    tabTextActive: { fontWeight: '700', color: c.primary },
    tabBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: RADII.pill, backgroundColor: c.border },
    tabBadgeActive: { backgroundColor: c.primaryLight },
    tabBadgeText: { fontSize: 12, fontWeight: '800', color: c.textSecondary },

    // Quantity stepper
    stepper: { gap: 10, marginBottom: 14 },
    stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
    stepperButton: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.border,
    },
    stepperSign: { fontSize: 24, fontWeight: '700', lineHeight: 28, color: c.text },
    stepperValue: {
      width: 96,
      fontSize: 28,
      fontWeight: '800',
      textAlign: 'center',
      paddingVertical: 4,
      color: c.text,
    },
    stepperQuickRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
    stepperQuick: {
      minWidth: 56,
      minHeight: 36,
      borderRadius: RADII.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.border,
    },
    stepperQuickText: { fontSize: 13, fontWeight: '700', color: c.text },

    // Empty state
    empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 28, paddingHorizontal: 20, gap: 8 },
    emptyIcon: {
      width: 64,
      height: 64,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
      backgroundColor: c.primaryLight,
    },
    emptyTitle: { fontSize: 16, fontWeight: '700', textAlign: 'center', color: c.text },
    emptyText: { maxWidth: 340, fontSize: 13, lineHeight: 19, textAlign: 'center', color: c.textSecondary },
    emptyAction: { marginTop: 8, minWidth: 180 },

    // Loading placeholder
    bone: { backgroundColor: c.control, borderRadius: 6 },
    boneTitle: { width: '55%', height: 14 },
    boneLine: { width: '90%', height: 10 },
    boneShort: { width: '35%', height: 10 },
    boneHero: { width: '100%', height: 220, borderRadius: RADII.card },
    boneValue: { width: '60%', height: 20, marginVertical: 4 },
    boneShortcut: { width: 52, height: 52, borderRadius: 26 },
    boneAvatar: { width: 40, height: 40, borderRadius: 20 },
    boneChart: { width: '100%', height: 150, borderRadius: RADII.field },
    boneRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    boneText: { flex: 1, gap: 8 },
    skeleton: { gap: 12 },
    skeletonCard: {
      gap: 14,
      padding: 16,
      borderWidth: 1,
      borderColor: c.cardBorder,
      borderRadius: RADII.card,
      backgroundColor: c.card,
    },

    // Bottom sheet
    sheetOverlay: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: FIXED.scrim,
      ...Platform.select({
        web: { position: 'fixed' as any, top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999 },
      }),
    },
    sheet: {
      width: '100%',
      borderTopLeftRadius: RADII.card,
      borderTopRightRadius: RADII.card,
      maxHeight: '90%',
      minHeight: '35%',
      paddingBottom: 8,
      backgroundColor: c.surface,
    },
    sheetTall: { height: '92%', maxHeight: '92%' },
    sheetFull: { flex: 1, maxHeight: '100%', borderTopLeftRadius: 0, borderTopRightRadius: 0 },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    sheetTitle: { flexShrink: 1, fontSize: 18, fontWeight: '700', color: c.text },
    sheetTitleMenu: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    sheetTitleAfterIcon: { marginLeft: 14 },
    sheetStatus: { fontSize: 12, lineHeight: 16, color: c.textSecondary },
    sheetActions: { flexDirection: 'row', gap: 4, marginLeft: 'auto', marginRight: 8 },
    sheetClose: { fontSize: 20, fontWeight: '600', color: c.textSecondary },
    sheetCloseBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -10,
    },
    sheetBody: { paddingHorizontal: 20, paddingTop: 16 },
    sheetBodyContent: { paddingBottom: 24 },
    /** Space between the cards of a long list */
    listItem: { paddingBottom: 12 },
    fill: { flex: 1 },

    // Alert popup
    dialogBackdrop: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 20,
      backgroundColor: FIXED.scrim,
    },
    dialog: {
      width: '100%',
      maxWidth: 380,
      alignItems: 'center',
      paddingHorizontal: 22,
      paddingTop: 26,
      paddingBottom: 22,
      borderRadius: RADII.card,
      borderWidth: 1,
      borderColor: c.cardBorder,
      backgroundColor: c.surface,
    },
    dialogIcon: {
      width: 54,
      height: 54,
      borderRadius: 27,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
      backgroundColor: c.primaryLight,
    },
    dialogTitle: { fontSize: 18, fontWeight: '800', textAlign: 'center', color: c.text },
    dialogCode: {
      alignSelf: 'stretch',
      marginTop: 12,
      paddingVertical: 14,
      borderRadius: RADII.notice,
      overflow: 'hidden',
      fontSize: 22,
      fontWeight: '800',
      letterSpacing: 1.5,
      textAlign: 'center',
      color: c.text,
      backgroundColor: c.primaryLight,
    },
    dialogMessage: {
      fontSize: 14,
      lineHeight: 21,
      textAlign: 'center',
      marginTop: 8,
      paddingHorizontal: 6,
      color: c.textSecondary,
    },
    dialogButtons: { flexDirection: 'row', gap: 10, marginTop: 24, width: '100%' },
    dialogList: { width: '100%', marginTop: 18, gap: 8 },
    dialogOption: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: RADII.notice,
      backgroundColor: c.surfaceElevated,
    },
    dialogOptionText: { flex: 1, fontSize: 14, fontWeight: '600', color: c.text },

    noTouch: { pointerEvents: 'none' },
    shrink: { flexShrink: 1 },
    halfRow: { flexDirection: 'row', gap: 12 },

    // Choice list
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 50,
      paddingVertical: 10,
      paddingHorizontal: 14,
      marginBottom: 6,
      borderRadius: RADII.notice,
      backgroundColor: c.raised,
    },
    optionSelected: { backgroundColor: c.primaryLight },
    optionText: { fontSize: 14.5, fontWeight: '600', color: c.text },
    optionDetail: { fontSize: 12, marginTop: 2, color: c.textSecondary },
    emptyLine: { fontSize: 13, lineHeight: 19, textAlign: 'center', paddingVertical: 16, color: c.textSecondary },

    // Calendar
    calendar: { width: '100%', maxWidth: 340, padding: 16, borderRadius: RADII.card, backgroundColor: c.surface },
    calendarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
    calendarArrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    calendarTitle: { fontSize: 16, fontWeight: '700', color: c.text },
    calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    calendarWeekday: {
      width: '14.28%',
      textAlign: 'center',
      fontSize: 12,
      fontWeight: '600',
      paddingBottom: 6,
      color: c.textSecondary,
    },
    calendarCell: { width: '14.28%', minHeight: 46, alignItems: 'center', justifyContent: 'center' },
    calendarDay: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'transparent',
    },
    calendarToday: { borderColor: c.primary },
    calendarSelected: { backgroundColor: c.primaryFill },
    calendarDayText: { fontSize: 14, fontWeight: '600', color: c.text },
    calendarBlocked: { opacity: 0.35 },

    // Charts
    chartCard: { gap: 10 },
    chartHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    chartTitle: { flexShrink: 1, fontSize: 15, fontWeight: '700', color: c.text },
    chartToggle: {
      minHeight: 40,
      minWidth: 48,
      justifyContent: 'center',
      alignItems: 'flex-end',
      paddingHorizontal: 8,
    },
    linkText: { fontSize: 13, fontWeight: '700', color: c.primary },
    /** Beside the touched point, over the chart */
    chartPopover: {
      position: 'absolute',
      top: 10,
      maxWidth: 190,
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: RADII.field,
      backgroundColor: isDark ? c.surfaceElevated : c.card,
      pointerEvents: 'none',
      ...shadow(isDark, 3, 0.2, 8, 4),
    },
    chartPopoverTitle: { fontSize: 12.5, fontWeight: '700', color: c.text },
    chartPoint: { fontSize: 12.5, color: c.textSecondary },
    legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    legendDot: { width: 10, height: 10, borderRadius: 5 },
    legendName: { fontSize: 12.5, color: c.textSecondary },
    legendValue: { fontSize: 13.5, fontWeight: '700', color: c.text },
    ring: { alignSelf: 'center', marginVertical: 4 },
    ringCentre: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
    ringLabel: { fontSize: 12, color: c.textSecondary },
    ringValue: { fontSize: 18, fontWeight: '800', color: c.text },
    ringRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 40,
      paddingHorizontal: 8,
      borderRadius: RADII.field,
    },
    ringRowName: { flex: 1, fontSize: 13.5, fontWeight: '600', color: c.text },
    rankRow: { gap: 5, paddingVertical: 4 },
    rankTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
    rankName: { flex: 1, fontSize: 13.5, fontWeight: '600', color: c.text },
    rankBar: { minWidth: 3, height: 8, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
    tableRow: { flexDirection: 'row', gap: 8, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: c.divider },
    tableHead: { flex: 1, fontSize: 12, fontWeight: '700', color: c.textSecondary },
    tableCell: { flex: 1, fontSize: 12.5, color: c.text },
    tableNumber: { textAlign: 'right' },
    attendanceDay: {
      width: 42,
      height: 46,
      borderRadius: RADII.field,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: 'transparent',
    },
    attendanceNumber: { fontSize: 12.5, fontWeight: '600', color: c.text },
    attendanceLetter: { fontSize: 12, fontWeight: '800' },

    // Visual data helpers: icon badges, avatars, progress & stacked bars, expandable toggles
    iconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.primaryLight,
    },
    iconCircleSm: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.raisedStrong,
    },
    avatarCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.primaryLight,
    },
    avatarText: { fontSize: 14, fontWeight: '800', color: c.primary },
    progressTrack: { height: 7, borderRadius: 4, overflow: 'hidden', backgroundColor: c.raisedStrong, width: '100%' },
    progressFill: { height: '100%', borderRadius: 4 },
    stackedBar: {
      height: 10,
      borderRadius: 5,
      overflow: 'hidden',
      flexDirection: 'row',
      backgroundColor: c.raisedStrong,
      width: '100%',
    },
    stackedSegment: { height: '100%' },
    metricRowClean: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 8,
      gap: 10,
    },
    metricRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
    metricRowLabel: { fontSize: 13.5, color: c.textSecondary, flexShrink: 1 },
    metricRowLabelStrong: { fontSize: 14.5, fontWeight: '800', color: c.text, flexShrink: 1 },
    metricRowVal: { fontSize: 14, fontWeight: '700', color: c.text },
    kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    kpiTile: {
      flexGrow: 1,
      flexBasis: '46%',
      minWidth: 144,
      borderRadius: RADII.notice,
      padding: 14,
      borderWidth: 1,
      borderColor: c.cardBorder,
      backgroundColor: c.card,
      gap: 6,
    },
    kpiTileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
    kpiTileLabel: { ...eyebrow, flex: 1, color: c.textSecondary },
    kpiTileVal: { fontSize: 20, fontWeight: '800', color: c.text },
    kpiTileSub: { fontSize: 12, color: c.textSecondary },
    detailsToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      minHeight: 40,
      paddingVertical: 6,
    },
    detailsToggleText: { fontSize: 13, fontWeight: '700', color: c.primary },
    sectionGroupToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 48,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: RADII.field,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.raised,
      marginBottom: 12,
    },
    sectionGroupTitle: { fontSize: 14, fontWeight: '700', color: c.text },

    // Screens
    screen: { flex: 1, backgroundColor: c.background },
    screenContent: { padding: 16, paddingBottom: NAV_CLEARANCE, gap: 12 },

    // Rows that open a page, and the pages themselves
    menuGroup: { ...eyebrow, marginTop: 8, marginBottom: 8, marginLeft: 4, color: c.textSecondary },
    menu: { padding: 0, paddingHorizontal: 16 },
    menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12 },
    menuDivider: { borderTopWidth: 1, borderTopColor: c.border },
    menuIcon: {
      width: 40,
      height: 40,
      borderRadius: RADII.field,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.primaryLight,
    },
    menuTitle: { fontSize: 15, fontWeight: '700', color: c.text },
    menuDetail: { fontSize: 12.5, marginTop: 2, color: c.textSecondary },
    helpRow: { paddingVertical: 4 },
    bodyText: { fontSize: 13.5, lineHeight: 20, marginTop: 4, color: c.textSecondary },
    checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
    checkText: { flex: 1, fontSize: 13.5, lineHeight: 19, color: c.text },
    moreOptions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
    pageBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 10,
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    pageBack: {
      width: 40,
      height: 40,
      borderRadius: RADII.field,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.button,
      borderWidth: isDark ? 0 : 1,
      borderColor: c.inputBorder,
    },
    pageTitle: { flex: 1, fontSize: 18, fontWeight: '800', color: c.text },
    pageNote: { fontSize: 13, lineHeight: 19, marginBottom: 12, color: c.textSecondary },
    countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
    testButton: { marginTop: 2, borderStyle: 'dashed' },
    testBar: {
      paddingVertical: 4,
      textAlign: 'center',
      fontSize: 12,
      fontWeight: '700',
      color: c.warning,
      backgroundColor: c.warningLight,
    },
    fieldTitle: { fontSize: 14, fontWeight: '700', marginBottom: 8, color: c.text },

    // Profile picture
    avatar: { alignItems: 'center', justifyContent: 'center' },
    avatarSmall: { width: 40, height: 40, borderRadius: 20 },
    avatarMedium: { width: 60, height: 60, borderRadius: 30 },
    avatarLarge: { width: 92, height: 92, borderRadius: 46 },
    avatarLogo: { width: 92, height: 92, borderRadius: 24 },
    avatarRing: {
      borderWidth: 1.5,
      borderColor: c.primary,
      borderRadius: AVATAR_RING / 2,
      width: AVATAR_RING,
      height: AVATAR_RING,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ringLine: { pointerEvents: 'none', ...StyleSheet.absoluteFill },
    avatarInitials: { fontSize: 20, fontWeight: '800', color: c.onPrimary },
    avatarInitialsSmall: { fontSize: 14 },
    avatarInitialsLarge: { fontSize: 30 },
    avatarChoices: { flexDirection: 'row', gap: 8, marginTop: 8 },
    avatarChoice: {
      flex: 1,
      alignItems: 'center',
      gap: 2,
      paddingVertical: 8,
      borderRadius: RADII.field,
      borderWidth: 1.5,
      borderColor: c.border,
    },
    avatarChoiceOn: { borderColor: c.primary },
    photoRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 14 },
    photoButtons: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    photoBadge: {
      position: 'absolute',
      right: -2,
      bottom: -2,
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: c.card,
      backgroundColor: c.primaryFill,
    },
    cropStage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 16 },
    cropFrame: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: c.raised },
    cropTools: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 8 },
    cropZoom: { minWidth: 38, textAlign: 'center', fontSize: 14, fontWeight: '700', color: c.text },
    cropFooter: { paddingHorizontal: 16 },

    // Card at the top of a page
    heroCard: { borderWidth: 1.5, borderColor: c.primaryBorder },
    heroPicture: {
      width: 54,
      height: 54,
      borderRadius: 15,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.primaryLight,
    },
    heroTitle: { fontSize: 18, fontWeight: '800', color: c.text },
    heroSubtitle: { fontSize: 13, marginTop: 2, color: c.textSecondary },
    heroBadge: { flexDirection: 'row', marginTop: 6 },
    heroBody: { gap: 10, marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: c.divider },

    // Home
    heroStatRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    heroDate: { fontSize: 13, fontWeight: '600', color: c.textSecondary },
    heroValue: { fontSize: 34, fontWeight: '800', marginVertical: 2, color: c.text },
    storeMark: { width: 54, height: 54 },
    quickRow: { flexDirection: 'row', gap: 8 },
    quickButton: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 4 },
    quickIcon: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.primaryLight,
    },
    quickLabel: { fontSize: 12, fontWeight: '600', textAlign: 'center', color: c.text },
    homeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    homeValue: { fontSize: 20, fontWeight: '800', marginVertical: 2, color: c.text },
    homeList: { gap: 2 },
    homeLine: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 6 },
    homeLineText: { flex: 1, fontSize: 14, fontWeight: '600', color: c.text },
    homeLineEnd: { alignItems: 'flex-end', gap: 4 },

    // Bottom buttons: search on the left, the menu in the centre, the assistant on the right
    cornerLayer: {
      ...StyleSheet.absoluteFill,
      pointerEvents: 'box-none',
      overflow: 'hidden',
      zIndex: 998,
      elevation: 19,
    },
    fanScrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 0, 0, 0.72)' },
    searchButton: {
      position: 'absolute',
      left: 14,
      width: CORNER_BUTTON,
      height: CORNER_BUTTON,
      borderRadius: CORNER_BUTTON / 2,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: c.primary,
      backgroundColor: c.button,
      ...shadow(isDark, 12, 0.2, 22, 8),
    },
    assistantButton: {
      position: 'absolute',
      right: 14,
      width: CORNER_BUTTON,
      height: CORNER_BUTTON,
      borderRadius: CORNER_BUTTON / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.button,
      ...shadow(isDark, 12, 0.2, 22, 8),
    },
    menuButton: {
      position: 'absolute',
      left: '50%',
      marginLeft: -CORNER_BUTTON / 2,
      width: CORNER_BUTTON,
      height: CORNER_BUTTON,
      borderRadius: CORNER_BUTTON / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.primaryFill,
      // Keeps it apart from the charts behind it, which have the same colour
      borderWidth: 1.5,
      borderColor: c.onPrimary,
      ...shadow(isDark, 12, 0.2, 22, 8),
    },
    // Holding the assistant button to speak
    voiceLayer: { ...StyleSheet.absoluteFill, pointerEvents: 'box-none' },
    voiceScrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 0, 0, 0.72)' },
    voiceCard: {
      position: 'absolute',
      left: 16,
      right: 16,
      padding: 20,
      gap: 12,
      alignItems: 'center',
      borderRadius: RADII.card,
      backgroundColor: c.surface,
    },
    voiceText: { fontSize: 20, lineHeight: 28, fontWeight: '700', textAlign: 'center', color: c.text },
    voiceHint: { fontSize: 13, color: c.textSecondary },
    voiceWaves: { position: 'absolute', right: 14 + (CORNER_BUTTON - VOICE_WAVES) / 2, pointerEvents: 'none' },
    fillAssistant: { backgroundColor: c.assistantFill },
    waveLayer: { ...StyleSheet.absoluteFill },
    // No shadow over the dimmed page: it shows up as a dark square
    assistantButtonOn: { backgroundColor: c.assistantFill, shadowOpacity: 0, elevation: 0 },

    // The two layers behind the menu items
    fanDisc: { position: 'absolute', borderWidth: 1, borderColor: c.border },
    fanDiscInner: { backgroundColor: c.surfaceElevated },
    fanDiscOuter: { backgroundColor: c.surface },
    // An icon with its name below
    fanItem: { position: 'absolute', left: '50%', marginLeft: -FAN.item / 2, width: FAN.item, height: FAN.item },
    fanItemTouch: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
    fanIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.primaryLight,
    },
    fanIconActive: { backgroundColor: c.primaryFill },
    fanLabel: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: c.text },
    fanLabelActive: { color: c.primary },

    // Roster day stepper
    dayStepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    dayStepperField: { flex: 1, marginBottom: 0 },
    dayStepperButton: {
      width: 46,
      height: 46,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: RADII.field,
      backgroundColor: c.raisedStrong,
    },

    fillWhatsapp: { backgroundColor: c.successLight, borderColor: c.successLight },
    textOnWhatsapp: { color: c.success },
  });
}

/** Styles whose value changes while an animation runs. */
export const animated = {
  fade: (opacity: Animated.Value) => ({ opacity }),
  grow: (scale: Animated.Value) => ({ transform: [{ scale }] }),
  /** The logo and the halo behind it while the app opens */
  breathe: (pulse: Animated.Value) => ({
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.06] }) }],
  }),
  halo: (pulse: Animated.Value) => ({
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.65, 0.16] }),
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.24] }) }],
  }),
  /** One wave around the assistant button: it turns and swells */
  wave: (turn: Animated.Value, swell: Animated.Value, backwards: boolean, from: number, to: number) => ({
    transform: [
      { rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', backwards ? '-360deg' : '360deg'] }) },
      { scale: swell.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) },
    ],
  }),
  /** One full turn */
  spin: (progress: Animated.Value) => ({
    transform: [{ rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }],
  }),
  slideUp: (translateY: Animated.Value) => ({ transform: [{ translateY }] }),
  /** Moves a menu item out from the button to its place: ring 0 is the inner one, angle 0 is level with the button. */
  fanOut: (progress: Animated.Value, ring: number, angle: number, isEndpoint: boolean) => {
    const steps = { inputRange: [ring * 0.3, 0.7 + ring * 0.3], extrapolate: 'clamp' as const };
    // Keep the two end buttons inside the screen while lifting the upper arc clear of the divider.
    const radius = FAN.rings[ring] + (ring && !isEndpoint ? FAN.outerClearance : 0);
    const radians = (angle * Math.PI) / 180;
    return {
      opacity: progress.interpolate({ ...steps, outputRange: [0, 1] }),
      transform: [
        { translateX: progress.interpolate({ ...steps, outputRange: [0, -Math.cos(radians) * radius] }) },
        { translateY: progress.interpolate({ ...steps, outputRange: [0, -Math.sin(radians) * radius] }) },
        { scale: progress.interpolate({ ...steps, outputRange: [0.4, 1] }) },
      ],
    };
  },
  fanDiscOut: (progress: Animated.Value, ring: number) => {
    const steps = { inputRange: [ring * 0.3, 0.7 + ring * 0.3], extrapolate: 'clamp' as const };
    return {
      opacity: progress.interpolate({ ...steps, outputRange: [0, 1] }),
      transform: [{ scale: progress.interpolate({ ...steps, outputRange: [0.2, 1] }) }],
    };
  },
};

/** Styles worked out from a number or colour while the app runs. */
export const computed = {
  height: (height: number): ViewStyle => ({ height }),
  width: (width: number): ViewStyle => ({ width }),
  widthPercent: (percent: number): ViewStyle => ({ width: `${percent}%` }),
  flex: (flex: number): ViewStyle => ({ flex }),
  padTop: (paddingTop: number): ViewStyle => ({ paddingTop }),
  padBottom: (paddingBottom: number): ViewStyle => ({ paddingBottom }),
  bottom: (bottom: number): ViewStyle => ({ bottom }),
  /** A menu layer, centred on the menu button. `bottom` is where the button starts. */
  fanDisc: (ring: number, bottom: number): ViewStyle => {
    const radius = FAN.rings[ring] + FAN.edge + (ring ? FAN.outerClearance : 0);
    return {
      width: radius * 2,
      height: radius * 2,
      borderRadius: radius,
      left: '50%',
      marginLeft: -radius,
      bottom: bottom + CORNER_BUTTON / 2 - radius,
    };
  },
  /** A menu item before it moves out, centred on the menu button. */
  fanItem: (bottom: number): ViewStyle => ({ bottom: bottom + (CORNER_BUTTON - FAN.item) / 2 }),
  marginLeft: (marginLeft: number): ViewStyle => ({ marginLeft }),
  /** Right of a point, or left of it in the second half */
  beside: (x: number, width: number): ViewStyle => (x > width / 2 ? { right: width - x + 10 } : { left: x + 10 }),
  box: (left: number, top: number, width: number, height: number): ImageStyle => ({
    position: 'absolute',
    left,
    top,
    width,
    height,
  }),
  fill: (backgroundColor: string): ViewStyle => ({ backgroundColor }),
};

export type GlobalStyles = ReturnType<typeof createStyles>;

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

export const getStyles = (colors: ThemeColors): GlobalStyles => (colors === darkColors ? darkStyles : lightStyles);

export const modelManagerStyles = StyleSheet.create({
  stack: { gap: 12, paddingBottom: 20 },
  card: { padding: 14, borderRadius: 14, gap: 5 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  title: { fontSize: 16, fontWeight: '700' },
  action: { paddingVertical: 12, paddingHorizontal: 4 },
});
