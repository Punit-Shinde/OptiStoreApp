import { useCallback, useEffect, useRef } from 'react';
import { useFields } from '../stores/useFields';

// Loaded safely: app builds made before voice was added do not have this native part
let Speech: typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule | null = null;
try {
  Speech = require('expo-speech-recognition').ExpoSpeechRecognitionModule;
} catch {
  console.log('[VoiceInput] Speech recognition is not part of this app build.');
}

const LOCALE = 'en-IN';

const MESSAGES: Record<string, string> = {
  'not-allowed': 'Allow the microphone for OptiStore in your phone settings to use voice.',
  'no-speech': 'I did not hear anything. Please try again.',
  'speech-timeout': 'I did not hear anything. Please try again.',
  network: 'Voice needs internet on this phone. You can type instead.',
  'audio-capture': 'The microphone is busy in another app.',
  busy: 'The microphone is busy. Please try again in a moment.',
  'language-not-supported': 'Indian English voice is not available on this phone.',
};

const UNITS =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' ',
  );
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const SCALES: Record<string, number> = { hundred: 100, thousand: 1000, lakh: 100000 };

/** "add twenty five bells" becomes "add 25 bells", because commands need digits. */
export function spokenNumbersToDigits(text: string): string {
  const out: string[] = [];
  let total = 0;
  let current = 0;
  let active = false;
  let last = '';
  const flush = () => {
    if (active) out.push(String(total + current));
    total = current = 0;
    active = false;
    last = '';
  };
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const w = word.toLowerCase();
    const unit = UNITS.indexOf(w);
    const ten = TENS.indexOf(w);
    if (unit >= 0) {
      if (last === 'unit' || (last === 'ten' && (unit === 0 || unit > 9))) flush();
      current += unit;
      active = true;
      last = 'unit';
    } else if (ten >= 0) {
      if (last === 'unit' || last === 'ten') flush();
      current += (ten + 2) * 10;
      active = true;
      last = 'ten';
    } else if (SCALES[w] && (active || /^\d+$/.test(out[out.length - 1] || ''))) {
      if (!active) current = Number(out.pop());
      if (w === 'hundred') current *= 100;
      else {
        total += current * SCALES[w];
        current = 0;
      }
      active = true;
      last = 'scale';
    } else {
      flush();
      out.push(word);
    }
  }
  flush();
  return out.join(' ');
}

/** Turns speech into text. `onDone` runs when the speaker is finished, not after a cancel or an error. */
export function useVoiceInput(onText: (text: string) => void, onDone?: () => void) {
  const [{ listening, error }, { listening: setListening, error: setError }] = useFields(() => ({
    listening: false,
    error: '',
  }));
  const endSession = useRef<(() => void) | null>(null);
  const latestOnText = useRef(onText);
  latestOnText.current = onText;
  const latestOnDone = useRef(onDone);
  latestOnDone.current = onDone;
  const started = useRef(false);

  /** Ends listening at once. Words still on the way are dropped. */
  const cancel = useCallback(() => {
    if (!endSession.current) return;
    endSession.current();
    Speech?.abort();
  }, []);
  useEffect(() => cancel, [cancel]);

  /** Stops the microphone; the last words still arrive. Does nothing while it is still starting. */
  const finish = () => {
    if (endSession.current && started.current) Speech?.stop();
  };

  const toggle = async (textBefore: string) => {
    if (endSession.current) {
      Speech?.stop(); // the last words still arrive
      return;
    }
    setError('');
    if (!Speech) {
      setError('Voice needs the newest version of the app. You can type instead.');
      return;
    }
    const speech = Speech;
    const subs: { remove: () => void }[] = [];
    let ended = false;
    const end = () => {
      ended = true;
      started.current = false;
      subs.forEach((s) => s.remove());
      endSession.current = null;
      setListening(false);
    };
    endSession.current = end;
    setListening(true);
    try {
      if (!speech.isRecognitionAvailable()) {
        end();
        setError('This phone has no voice typing service. You can type instead.');
        return;
      }
      const permission = await speech.requestPermissionsAsync();
      if (ended) return; // closed while the permission question was open
      if (!permission.granted) {
        end();
        setError(MESSAGES['not-allowed']);
        return;
      }
      const before = textBefore.trim();
      subs.push(
        speech.addListener('result', (e) => {
          const heard = (e.results[0]?.transcript || '').trim().replace(/[.?!]+$/, '');
          if (!heard) return;
          latestOnText.current([before, spokenNumbersToDigits(heard)].filter(Boolean).join(' '));
        }),
        speech.addListener('error', (e) => {
          end();
          if (e.error !== 'aborted')
            setError(MESSAGES[e.error] || 'Voice did not work. Please try again or type instead.');
        }),
        speech.addListener('end', () => {
          end();
          latestOnDone.current?.();
        }),
      );
      speech.start({ lang: LOCALE, interimResults: true, continuous: false });
      started.current = true;
    } catch (err) {
      console.warn('[VoiceInput] Could not start:', err);
      end();
      setError('Voice did not work. Please try again or type instead.');
    }
  };

  return { listening, error, toggle, finish, cancel, clearError: () => setError('') };
}
