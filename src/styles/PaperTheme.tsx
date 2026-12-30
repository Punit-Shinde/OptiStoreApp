import React, { useMemo } from 'react';
import { configureFonts, MD3DarkTheme, MD3LightTheme, PaperProvider } from 'react-native-paper';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import { FONT } from './global';
import { useStyles } from './useStyles';

const fonts = configureFonts({ config: { fontFamily: FONT.regular } });

/** Gives React Native Paper fields OptiStore's colours, font and icons. */
export const PaperTheme: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { colors } = useStyles();
  const theme = useMemo(() => {
    const base = colors.statusBarStyle === 'light-content' ? MD3DarkTheme : MD3LightTheme;
    return {
      ...base,
      fonts,
      colors: {
        ...base.colors,
        primary: colors.primary,
        onPrimary: colors.onPrimary,
        background: colors.background,
        surface: colors.surface,
        onSurface: colors.text,
        onSurfaceVariant: colors.textSecondary,
        outline: colors.fieldOutline,
        error: colors.danger,
      },
    };
  }, [colors]);
  return (
    <PaperProvider
      theme={theme}
      settings={{ icon: ({ name, size, color }) => <IconifyIcon name={name as any} size={size} color={color} /> }}
    >
      {children}
    </PaperProvider>
  );
};
