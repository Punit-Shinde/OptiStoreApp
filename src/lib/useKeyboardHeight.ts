import { useEffect } from 'react';
import { Keyboard, Platform } from 'react-native';
import { useFields } from '../stores/useFields';

/** Height of the open keyboard, or 0 while it is closed. */
export function useKeyboardHeight(): number {
  const [{ height }, { height: setHeight }] = useFields(() => ({
    height: 0,
  }));
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) =>
      setHeight(e.endCoordinates?.height || 0),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [setHeight]);
  return height;
}
