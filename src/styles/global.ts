import { Appearance, StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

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
  whatsapp: '#25D366',
  /** Behind popups */
  scrim: 'rgba(0, 0, 0, 0.6)',
  /** Labels on top of a photo or the camera */
  photoLabel: 'rgba(0, 0, 0, 0.6)',
  /** Behind a photo that does not fill its box */
  photoBackdrop: '#121212',
  paperBorder: '#E4E4E7',
} as const;

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  /** Raised box inside a surface: white in light mode, a lighter grey in dark mode */
  raised: string;
  raisedStrong: string;
  /** Neutral fill for round controls and dots */
  control: string;
  card: string;
  cardBorder: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  primary: string;
  primaryLight: string;
  primaryDark: string;
  /** Text and icons on a solid primary or status colour */
  onPrimary: string;
  /** Count badge inside a solid primary button */
  onPrimaryTint: string;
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
  tabBarBg: string;
  tabBarBorder: string;
  statusBarStyle: 'light-content' | 'dark-content';
}

export const lightColors: ThemeColors = {
  background: '#FFFFFF',
  surface: '#F4F4F5',
  surfaceElevated: '#FFFFFF',
  raised: '#FFFFFF',
  raisedStrong: '#FFFFFF',
  control: '#E4E4E7',
  card: '#F4F4F5',
  cardBorder: '#E4E4E7',
  text: '#09090B',
  textSecondary: '#71717A',
  textTertiary: '#A1A1AA',
  primary: '#4F46E5',
  primaryLight: '#EEF2FF',
  primaryDark: '#4338CA',
  onPrimary: '#FFFFFF',
  onPrimaryTint: 'rgba(255, 255, 255, 0.25)',
  accent: '#E4E4E7',
  // The darker shades: `dark` is too pale for small text on our greys (below 4.5:1), except red
  success: PALETTE.success.darker,
  successLight: PALETTE.success.lighter,
  warning: PALETTE.warning.darker,
  warningLight: PALETTE.warning.lighter,
  danger: PALETTE.error.dark,
  dangerLight: PALETTE.error.lighter,
  info: PALETTE.info.darker,
  infoLight: PALETTE.info.lighter,
  border: '#E4E4E7',
  divider: '#E4E4E7',
  inputBg: '#F4F4F5',
  inputBorder: '#E4E4E7',
  tabBarBg: '#09090B',
  tabBarBorder: '#27272A',
  statusBarStyle: 'dark-content',
};

export const darkColors: ThemeColors = {
  background: '#121212',
  surface: '#1E1E1E',
  surfaceElevated: '#262626',
  raised: '#262626',
  raisedStrong: '#333333',
  control: '#333333',
  card: '#1E1E1E',
  cardBorder: '#333333',
  text: '#F4F4F5',
  textSecondary: '#A1A1AA',
  textTertiary: '#85858F',
  primary: '#818CF8',
  primaryLight: '#2A2B45',
  primaryDark: '#6366F1',
  onPrimary: FIXED.ink,
  onPrimaryTint: 'rgba(0, 0, 0, 0.18)',
  accent: '#2E2E2E',
  success: PALETTE.success.main,
  successLight: '#1E3226',
  warning: PALETTE.warning.main,
  warningLight: '#392F1A',
  danger: PALETTE.error.main,
  dangerLight: '#352420',
  info: PALETTE.info.main,
  infoLight: '#1D3031',
  border: '#333333',
  divider: '#333333',
  inputBg: '#262626',
  inputBorder: '#3D3D3D',
  tabBarBg: '#161616',
  tabBarBorder: '#2A2A2A',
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
  fontSize: 11,
  fontWeight: '700',
  letterSpacing: 0.6,
  textTransform: 'uppercase',
};

/** field: inputs and buttons. notice: alerts and inner boxes. card: cards and popups. */
export const RADII = { field: 10, notice: 16, card: 22, pill: 999 } as const;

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
    shadowCard: isDark ? {} : shadow(false, 6, 0.14, 14, 3),
    shadowDropdown: shadow(isDark, 12, 0.2, 22, 8),
    shadowDialog: shadow(isDark, 20, 0.24, 36, 12),

    textSuccess: { color: c.success },
    textWarning: { color: c.warning },
    textDanger: { color: c.danger },
    textOnPrimary: { color: c.onPrimary },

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

    fillWhatsapp: { backgroundColor: FIXED.whatsapp, borderColor: FIXED.whatsapp },
    textOnWhatsapp: { color: FIXED.ink },
  });
}

export type GlobalStyles = ReturnType<typeof createStyles>;

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

export const getStyles = (colors: ThemeColors): GlobalStyles => (colors === darkColors ? darkStyles : lightStyles);
