import { StyleSheet } from 'react-native';
import { darkColors } from '../global';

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
