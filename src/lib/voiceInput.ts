import { useCallback, useEffect, useRef } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import { useFields } from '../stores/useFields';
import { getConfigValue, getDatabase, setConfigValue } from './db';
import { hindiToHinglish } from './hindiVoice';
import { languageStore } from './translate';

// Loaded safely: app builds made before voice was added do not have this native part
let Speech: typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule | null = null;
try {
  Speech = require('expo-speech-recognition').ExpoSpeechRecognitionModule;
} catch {
  console.log('[VoiceInput] Speech recognition is not part of this app build.');
}

export type VoiceLanguage = 'en' | 'hi';
const LOCALES: Record<VoiceLanguage, string> = { en: 'en-IN', hi: 'hi-IN' };

/** The language spoken into the mic. null until the owner picks one: then it goes with the app's language. */
const voiceStore = createStore(() => ({ picked: null as VoiceLanguage | null }));
let isLoaded = false;
const loadVoiceLanguage = () => {
  if (isLoaded) return;
  isLoaded = true;
  getConfigValue('voice_language')
    .then((saved) => {
      if (voiceStore.getState().picked === null && (saved === 'en' || saved === 'hi'))
        voiceStore.setState({ picked: saved });
    })
    .catch((err) => console.warn('[VoiceInput] Could not read the voice language:', err));
};
const voiceLanguage = (): VoiceLanguage =>
  voiceStore.getState().picked ?? (languageStore.getState().language === 'hinglish' ? 'hi' : 'en');
export const setVoiceLanguage = (picked: VoiceLanguage) => {
  voiceStore.setState({ picked });
  setConfigValue('voice_language', picked).catch((err) =>
    console.warn('[VoiceInput] Could not save the voice language:', err),
  );
};
export function useVoiceLanguage(): VoiceLanguage {
  const picked = useStore(voiceStore, (state) => state.picked);
  const language = useStore(languageStore, (state) => state.language);
  useEffect(loadVoiceLanguage, []);
  return picked ?? (language === 'hinglish' ? 'hi' : 'en');
}

/** Names as they are saved, to write a spoken name the same way */
async function shopNames(): Promise<string[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ name: string }>(
    `SELECT name FROM items WHERE is_active = 1 UNION SELECT name FROM contacts WHERE is_active = 1 AND is_deleted = 0
     UNION SELECT name FROM staff WHERE is_active = 1`,
  );
  return rows.map((row) => row.name);
}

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
  useEffect(loadVoiceLanguage, []);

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
      const language = voiceLanguage();
      const names = language === 'hi' ? await shopNames().catch(() => []) : [];
      if (ended) return;
      subs.push(
        speech.addListener('result', (e) => {
          const words = (e.results[0]?.transcript || '').trim().replace(/[.?!।]+$/, '');
          const heard = language === 'hi' ? hindiToHinglish(words, names) : words;
          if (!heard) return;
          latestOnText.current([before, spokenNumbersToDigits(heard)].filter(Boolean).join(' '));
        }),
        speech.addListener('error', (e) => {
          end();
          if (e.error !== 'aborted')
            setError(
              (language === 'hi' && e.error === 'language-not-supported'
                ? 'Hindi voice is not available on this phone. Change it to English in the Store Assistant.'
                : MESSAGES[e.error]) || 'Voice did not work. Please try again or type instead.',
            );
        }),
        speech.addListener('end', () => {
          end();
          latestOnDone.current?.();
        }),
      );
      speech.start({ lang: LOCALES[language], interimResults: true, continuous: false });
      started.current = true;
    } catch (err) {
      console.warn('[VoiceInput] Could not start:', err);
      end();
      setError('Voice did not work. Please try again or type instead.');
    }
  };

  return { listening, error, toggle, finish, cancel, clearError: () => setError('') };
}
