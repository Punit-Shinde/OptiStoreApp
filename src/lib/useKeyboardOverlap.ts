import { useEffect, type RefObject } from 'react';
import { Keyboard, Platform, type View } from 'react-native';
import { keyboardOverlap } from './keyboardOverlap';
import { useFields } from '../stores/useFields';

const CLOSED = { isOpen: false, covered: 0 };

/**
 * Whether the keyboard is open, and how much of a full-screen window it covers. The window is measured after the
 * keyboard opens, because some phones shrink it and some do not.
 */
export function useKeyboardOverlap(
  window: RefObject<React.ComponentRef<typeof View> | null>,
  active: boolean,
): { isOpen: boolean; covered: number } {
  const [{ state }, { state: setState }] = useFields(() => ({
    state: CLOSED,
  }));

  useEffect(() => {
    if (!active) return;
    let timers: ReturnType<typeof setTimeout>[] = [];
    const stopTimers = () => {
      timers.forEach(clearTimeout);
      timers = [];
    };
    const opened = (keyboardTop: number) => {
      stopTimers();
      const update = () =>
        window.current?.measure((_x, _y, _width, height) =>
          setState({ isOpen: true, covered: keyboardOverlap(height || 0, keyboardTop) }),
        );
      update();
      // Again later, for phones that take a moment to shrink the window
      timers = [setTimeout(update, 100), setTimeout(update, 350)];
    };

    const already = Keyboard.isVisible?.() ? Keyboard.metrics() : undefined;
    if (already) opened(already.screenY);
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) =>
      opened(e.endCoordinates.screenY),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      stopTimers();
      setState(CLOSED);
    });
    return () => {
      stopTimers();
      show.remove();
      hide.remove();
      setState(CLOSED);
    };
  }, [active, setState, window]);

  return state;
}
