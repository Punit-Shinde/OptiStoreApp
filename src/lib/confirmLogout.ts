import { getBillDraft } from './billDraft';
import { customAlert as Alert } from './customAlert';

/** Logging out also drops the bill that is being made, so it is asked first */
export function confirmLogout(logout: () => unknown): void {
  Alert.alert(
    'Log Out?',
    getBillDraft().cart.length
      ? 'The bill you are making will be lost. Your saved store data stays on this phone.'
      : 'Your store data stays on this phone.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: () => void logout() },
    ],
  );
}
