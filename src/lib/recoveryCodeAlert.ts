import { customAlert as Alert } from './customAlert';

/** The code cannot be shown again, because only a scrambled copy of it is stored. */
export function showRecoveryCode(code: string): void {
  Alert.alert(
    'Write Down This Code',
    `${code}\n\nYou need this recovery code if you forget your password. It will not be shown again.`,
    [{ text: 'I Have Saved It' }],
    { cancelable: false },
  );
}
