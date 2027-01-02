import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import { getConfigValue, setConfigValue } from './db';

/** How the assistant answers. Saved with the store, so a restored backup brings it back. */

export const AI_SETTINGS_KEY = 'ai_settings';

export type ReplyStyle = 'concise' | 'simple' | 'normal' | 'detailed';

/** Only for replies an AI model writes. Figures from the records always look the same. */
export const REPLY_STYLES: {
  id: ReplyStyle;
  label: string;
  detail: string;
  /** What the model is told */
  expertise: string;
  /** The longest reply of Local AI, in tokens */
  length: number;
}[] = [
  {
    id: 'concise',
    label: 'Concise',
    detail: 'One or two sentences',
    expertise: 'Answer in one or two short sentences.',
    length: 160,
  },
  {
    id: 'simple',
    label: 'Simple',
    detail: 'Easy words, for a new owner or staff',
    expertise: 'Use very easy everyday words and short sentences, without business terms.',
    length: 320,
  },
  { id: 'normal', label: 'Normal', detail: 'Short and practical', expertise: 'Keep it short.', length: 420 },
  {
    id: 'detailed',
    label: 'Detailed',
    detail: 'Steps, reasons and an example',
    expertise: 'Explain it step by step, with the reasons and one example.',
    length: 560,
  },
];
export const styleOf = (id: ReplyStyle) => REPLY_STYLES.find((style) => style.id === id)!;

export interface AiSettings {
  /** Who understands the owner: 'store' needs no model, 'local' runs on the phone */
  model: string;
  style: ReplyStyle;
}

export const DEFAULT_AI_SETTINGS: AiSettings = { model: 'store', style: 'normal' };

/** Anything missing or damaged goes back to its first value */
export function readAiSettings(saved: string | null | undefined): AiSettings {
  let found: Partial<AiSettings> = {};
  try {
    const parsed = JSON.parse(saved || '{}');
    if (parsed && typeof parsed === 'object') found = parsed;
  } catch {}
  return {
    model: typeof found.model === 'string' && found.model ? found.model : DEFAULT_AI_SETTINGS.model,
    style: REPLY_STYLES.some(({ id }) => id === found.style) ? found.style! : DEFAULT_AI_SETTINGS.style,
  };
}

export const aiSettings = createStore<AiSettings>(() => DEFAULT_AI_SETTINGS);

/** Reads them again: when the app opens, and after the data was restored or deleted */
export const loadAiSettings = async () => aiSettings.setState(readAiSettings(await getConfigValue(AI_SETTINGS_KEY)));

/** Saved first, so the screen never shows a choice that is lost when the app closes */
export async function changeAiSettings(change: Partial<AiSettings>): Promise<void> {
  const next = readAiSettings(JSON.stringify({ ...aiSettings.getState(), ...change }));
  await setConfigValue(AI_SETTINGS_KEY, JSON.stringify(next));
  aiSettings.setState(next);
}

export const useAiSettings = () => useStore(aiSettings);
