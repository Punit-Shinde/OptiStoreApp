import { customAlert as Alert } from './customAlert';

/** The code cannot be shown again, because only a scrambled copy of it is stored. */
export function showRecoveryCode(code: string): void {
  Alert.show({
    title: 'Write Down This Code',
    code,
    message:
      'You need this recovery code if you forget your password. It will not be shown again. Hold the code to copy it.',
    buttons: [{ text: 'I Have Saved It' }],
    cancelable: false,
  });
}
