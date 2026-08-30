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
  background: '#F5F6FA',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  card: '#FFFFFF',
  cardBorder: '#E8EBF0',
  text: '#0F172A',
  textSecondary: '#64748B',
  textTertiary: '#94A3B8',
  primary: '#6366F1',
  primaryLight: '#EEF2FF',
  primaryDark: '#4F46E5',
  accent: '#8B5CF6',
  success: '#10B981',
  successLight: '#ECFDF5',
  warning: '#F59E0B',
  warningLight: '#FFFBEB',
  danger: '#EF4444',
  dangerLight: '#FEF2F2',
  info: '#3B82F6',
  infoLight: '#EFF6FF',
  border: '#E2E8F0',
  divider: '#F1F5F9',
  inputBg: '#F8FAFC',
  inputBorder: '#CBD5E1',
  shadow: 'rgba(0, 0, 0, 0.08)',
  tabBarBg: '#FFFFFF',
  tabBarBorder: '#E2E8F0',
  statusBarStyle: 'dark-content',
};

export const darkColors: ThemeColors = {
  background: '#0B0F1A',
  surface: '#141929',
  surfaceElevated: '#1C2235',
  card: '#171D2E',
  cardBorder: '#252D42',
  text: '#F1F5F9',
  textSecondary: '#94A3B8',
  textTertiary: '#64748B',
  primary: '#818CF8',
  primaryLight: '#1E1B4B',
  primaryDark: '#6366F1',
  accent: '#A78BFA',
  success: '#34D399',
  successLight: '#064E3B',
  warning: '#FBBF24',
  warningLight: '#451A03',
  danger: '#F87171',
  dangerLight: '#450A0A',
  info: '#60A5FA',
  infoLight: '#172554',
  border: '#252D42',
  divider: '#1C2235',
  inputBg: '#1C2235',
  inputBorder: '#334155',
  shadow: 'rgba(0, 0, 0, 0.3)',
  tabBarBg: '#141929',
  tabBarBorder: '#252D42',
  statusBarStyle: 'light-content',
};

export function getThemeColors(mode: ThemeMode): ThemeColors {
  if (mode === 'system') {
    const systemScheme = Appearance.getColorScheme();
    return systemScheme === 'dark' ? darkColors : lightColors;
  }
  return mode === 'dark' ? darkColors : lightColors;
}
