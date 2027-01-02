import { useCallback, useEffect, useRef } from 'react';
import { useFields } from '../stores/useFields';

// Loaded safely: app builds made before read-aloud was added do not have this native part
let Speech: typeof import('expo-speech') | null = null;
try {
  Speech = require('expo-speech');
} catch {
  console.log('[ReadAloud] Text to speech is not part of this app build.');
}

/** Bullets are for the eye only, and "₹-" style amounts read badly. */
export const speakableText = (text: string) =>
  text
    .replace(/^\s*•\s*/gm, '')
    .replace(
      /₹([\d,]+(?:\.\d+)?)/g,
      (_all, amount: string) => `${amount.replace(/,/g, '').replace(/\.00$/, '')} rupees`,
    )
    .replace(/\n+/g, '.\n')
    .replace(/([.:?!])\.\n/g, '$1\n')
    .trim();

/** Reads one answer at a time with the phone's own voice. */
export function useReadAloud() {
  const [{ reading, error }, { reading: setReading, error: setError }] = useFields(() => ({
    /** Which answer is being read, or -1 */
    reading: -1,
    error: '',
  }));
  const session = useRef(0);

  const stop = useCallback(() => {
    session.current++;
    setReading(-1);
    setError('');
    Speech?.stop()?.catch(() => {});
  }, [setError, setReading]);
  useEffect(() => stop, [stop]);

  const toggle = async (index: number, text: string) => {
    const wasReading = reading === index;
    stop();
    if (wasReading) return;
    if (!Speech) {
      setError('Read-aloud needs the newest version of the app.');
      return;
    }
    const mine = session.current;
    // Callbacks of an answer that was already replaced are ignored
    const finish = (message = '') => {
      if (session.current !== mine) return;
      setReading(-1);
      setError(message);
    };
    setReading(index);
    try {
      Speech.speak(speakableText(text), {
        language: 'en-IN',
        rate: 0.95,
        onDone: () => finish(),
        onStopped: () => finish(),
        onError: () => finish('Your phone could not read this aloud. Check the voice settings on your phone.'),
      });
    } catch (err) {
      console.warn('[ReadAloud] Could not start:', err);
      finish('Your phone could not read this aloud. Check the voice settings on your phone.');
    }
  };

  return { reading, error, toggle, stop };
}
