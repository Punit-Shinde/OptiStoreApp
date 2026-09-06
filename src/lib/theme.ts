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
  surface: '#F4F4F5',
  surfaceElevated: '#FFFFFF',
  card: '#F4F4F5',
  cardBorder: '#E4E4E7',
  text: '#09090B',
  textSecondary: '#71717A',
  textTertiary: '#A1A1AA',
  primary: '#09090B',
  primaryLight: '#F4F4F5',
  primaryDark: '#000000',
  accent: '#E4E4E7',
  success: '#16A34A',
  successLight: '#DCFCE7',
  warning: '#D97706',
  warningLight: '#FEF3C7',
  danger: '#DC2626',
  dangerLight: '#FEE2E2',
  info: '#475569',
  infoLight: '#F1F5F9',
  border: '#E4E4E7',
  divider: '#E4E4E7',
  inputBg: '#F4F4F5',
  inputBorder: '#E4E4E7',
  shadow: 'rgba(0, 0, 0, 0.06)',
  tabBarBg: '#09090B',
  tabBarBorder: '#27272A',
  statusBarStyle: 'dark-content',
};

export const darkColors: ThemeColors = {
  background: '#09090B',
  surface: '#18181B',
  surfaceElevated: '#27272A',
  card: '#18181B',
  cardBorder: '#27272A',
  text: '#FAFAFA',
  textSecondary: '#A1A1AA',
  textTertiary: '#71717A',
  primary: '#FAFAFA',
  primaryLight: '#27272A',
  primaryDark: '#FFFFFF',
  accent: '#27272A',
  success: '#22C55E',
  successLight: '#052E16',
  warning: '#F59E0B',
  warningLight: '#451A03',
  danger: '#EF4444',
  dangerLight: '#450A0A',
  info: '#94A3B8',
  infoLight: '#1E293B',
  border: '#27272A',
  divider: '#27272A',
  inputBg: '#18181B',
  inputBorder: '#27272A',
  shadow: 'rgba(0, 0, 0, 0.5)',
  tabBarBg: '#09090B',
  tabBarBorder: '#27272A',
  statusBarStyle: 'light-content',
};

export function getThemeColors(mode: ThemeMode): ThemeColors {
  if (mode === 'system') {
    const systemScheme = Appearance.getColorScheme();
    return systemScheme === 'dark' ? darkColors : lightColors;
  }
  return mode === 'dark' ? darkColors : lightColors;
}
