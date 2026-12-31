import { StyleSheet } from 'react-native';
import { darkColors, lightColors, type ThemeColors } from '../global';

const LOGO = 96;
const HALO = LOGO + 40;

const create = (c: ThemeColors) =>
  StyleSheet.create({
    center: {
      flex: 1,
      backgroundColor: c.background,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
    },
    errorTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: c.danger,
      marginBottom: 8,
    },
    errorSub: {
      fontSize: 13,
      color: c.textSecondary,
      textAlign: 'center',
    },
  });

/** Shown before the store's own settings are read, so these follow the phone's theme */
export const appStyles = { light: create(lightColors), dark: create(darkColors) };

export const brandLoaderStyles = StyleSheet.create({
  stage: { width: HALO, height: HALO, alignItems: 'center', justifyContent: 'center' },
  halo: {
    position: 'absolute',
    width: HALO,
    height: HALO,
    borderRadius: Math.round(HALO * 0.34),
    borderWidth: 2,
    borderColor: '#C297FC',
    backgroundColor: '#C297FC33',
  },
  logo: { width: LOGO, height: LOGO },
});
