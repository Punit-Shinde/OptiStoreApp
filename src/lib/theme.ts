import { Appearance } from 'react-native';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  card: string;
  cardBorder: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  primary: string;
  primaryLight: string;
  primaryDark: string;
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
  shadow: string;
  tabBarBg: string;
  tabBarBorder: string;
  statusBarStyle: 'light-content' | 'dark-content';
}

export const lightColors: ThemeColors = {
  background: '#FFFFFF',
  surface: '#FAFAFA',
  surfaceElevated: '#FFFFFF',
  card: '#FAFAFA',
  cardBorder: '#E5E5E5',
  text: '#0A0A0A',
  textSecondary: '#737373',
  textTertiary: '#A1A1A1',
  primary: '#156DFF',
  primaryLight: '#EBF2FF',
  primaryDark: '#0A52CC',
  accent: '#F5F5F5',
  success: '#10B981',
  successLight: '#ECFDF5',
  warning: '#FEF2E7',
  warningLight: '#FFFBEB',
  danger: '#E82628',
  dangerLight: '#FFE7E6',
  info: '#2563EF',
  infoLight: '#EFF6FF',
  border: '#E5E5E5',
  divider: '#F5F5F5',
  inputBg: '#F5F5F5',
  inputBorder: '#E5E5E5',
  shadow: 'rgba(0, 0, 0, 0.08)',
  tabBarBg: '#171717',
  tabBarBorder: '#282828',
  statusBarStyle: 'dark-content',
};

export const darkColors: ThemeColors = {
  background: '#0A0A0A',
  surface: '#171717',
  surfaceElevated: '#262626',
  card: '#171717',
  cardBorder: '#282828',
  text: '#FAFAFA',
  textSecondary: '#A1A1A1',
  textTertiary: '#525252',
  primary: '#156DFF',
  primaryLight: '#0F2F66',
  primaryDark: '#3885FF',
  accent: '#404040',
  success: '#34D399',
  successLight: '#064E3B',
  warning: '#25150A',
  warningLight: '#451A03',
  danger: '#FC383A',
  dangerLight: '#240B11',
  info: '#3B82F6',
  infoLight: '#172554',
  border: '#282828',
  divider: '#262626',
  inputBg: '#171717',
  inputBorder: '#282828',
  shadow: 'rgba(0, 0, 0, 0.4)',
  tabBarBg: '#171717',
  tabBarBorder: '#282828',
  statusBarStyle: 'light-content',
};

export function getThemeColors(mode: ThemeMode): ThemeColors {
  if (mode === 'system') {
    const systemScheme = Appearance.getColorScheme();
    return systemScheme === 'dark' ? darkColors : lightColors;
  }
  return mode === 'dark' ? darkColors : lightColors;
}
