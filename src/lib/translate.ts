import { createStore, useStore } from 'zustand';
import { HINGLISH } from './hinglish';
import type { AppLanguage } from './i18n';

/** Kept apart from the app store, so text only draws again when the language changes */
export const languageStore = createStore<{ language: AppLanguage }>(() => ({ language: 'en_simple' }));

const has = (text: string) => Object.prototype.hasOwnProperty.call(HINGLISH, text);
const literal = (key: string) => key.split('{}').join('');

/** Sentences with values in them. The one with the most fixed words is tried first. */
let patterns: { regex: RegExp; hinglish: string }[] | null = null;
function getPatterns() {
  patterns ??= Object.keys(HINGLISH)
    .filter((key) => key.includes('{}'))
    .sort((a, b) => literal(b).length - literal(a).length)
    .map((key) => ({
      regex: new RegExp(
        `^${key
          .split('{}')
          .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
          .join('(.*?)')}$`,
      ),
      hinglish: HINGLISH[key],
    }));
  return patterns;
}

const cache = new Map<string, string>();
const CACHE_SIZE = 2000;

function lookUp(text: string, depth: number): string {
  if (has(text)) return HINGLISH[text];
  for (const { regex, hinglish } of getPatterns()) {
    const values = text.match(regex)?.slice(1);
    if (!values) continue;
    let next = 0;
    return hinglish.replace(/\{(\d?)\}/g, (_, place, at) => {
      const value = values[place ? Number(place) - 1 : next++];
      const said = depth > 0 ? inHinglish(value, depth - 1) : value;
      // "today" moved to the front of the sentence
      return at === 0 && said !== value ? said[0].toUpperCase() + said.slice(1) : said;
    });
  }
  // A row in a list reads the same without its dot
  return text.startsWith('• ') ? `• ${inHinglish(text.slice(2), depth)}` : text;
}

/** Text that has no Hinglish, such as names, comes back as it was */
export function inHinglish(text: string, depth = 1): string {
  if (!/[A-Za-z]{2}/.test(text)) return text;
  if (text.includes('\n') && !has(text)) {
    return text
      .split('\n')
      .map((line) => inHinglish(line, depth))
      .join('\n');
  }
  const cacheKey = `${depth}${text}`;
  const known = cache.get(cacheKey);
  if (known !== undefined) return known;
  const clean = text.trim();
  const result = text.replace(clean, () => lookUp(clean, depth));
  if (cache.size >= CACHE_SIZE) cache.clear();
  cache.set(cacheKey, result);
  return result;
}

/** Turns the English on a screen into the chosen language */
export function useTranslate(): <T extends string | undefined>(text: T) => T {
  const language = useStore(languageStore, (state) => state.language);
  return (text) => (text && language === 'hinglish' ? (inHinglish(text) as typeof text) : text);
}
