import { useAppStore } from '../lib/store';
import { getStyles } from './global';

/** Shared styles for the current theme. Use `s` for styles and `colors` only for icon props. */
export function useStyles() {
  const { colors } = useAppStore('colors');
  return { s: getStyles(colors), colors };
}
