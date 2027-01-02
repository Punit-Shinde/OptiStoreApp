/** Finds names by how they sound, so "Mina" finds "Meena" and "kavar" finds "Cover". */

const wordsIn = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);

/** The consonants of a word, with letters that sound the same made equal */
export function soundKey(word: string): string {
  const same = word
    .toLowerCase()
    .replace(/ch/g, '1')
    .replace(/ph/g, 'f')
    .replace(/([bdgjkst])h/g, '$1')
    .replace(/ck|c|q/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/m(?=[bp])/g, 'n');
  const first = /^[aeiou]/.test(same) ? 'a' : '';
  return first + same.replace(/[aeiouy]/g, '').replace(/([a-z])\1+/g, '$1');
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** How far apart two words are, or null when they are different words */
function apart(said: string, word: string): number | null {
  if (said === word) return 0;
  // A number is never guessed
  if (/\d/.test(said + word)) return soundKey(said) === soundKey(word) ? 1 : null;
  const away = distance(said, word);
  const longest = Math.max(said.length, word.length);
  if (longest >= 4 && away === 1) return 1;
  const key = soundKey(said);
  // Short words share their consonants by chance, so those must be spelled alike too
  return key === soundKey(word) && (key.length >= 3 || away <= Math.max(2, longest / 2)) ? away : null;
}

/** The word of these names that sounds most like this one, written as in the name */
export function soundingWord(said: string, names: string[]): string | null {
  let best: string | null = null;
  let bestAway = Infinity;
  for (const word of names.flatMap((name) => name.split(/[^\p{L}\p{M}\p{N}]+/u)).filter(Boolean)) {
    const away = apart(said.toLowerCase(), word.toLowerCase());
    if (away !== null && away < bestAway) {
      best = word;
      bestAway = away;
    }
  }
  return best;
}

/** Names close to what was written, the closest first. Every word must be close to a word of the name. */
export function closeNames(query: string, names: string[], max = 4): string[] {
  const words = wordsIn(query);
  if (!words.length) return [];
  const found: { name: string; away: number }[] = [];
  for (const name of new Set(names)) {
    const parts = wordsIn(name);
    const each = words.map((w) => Math.min(...parts.map((p) => apart(w, p) ?? Infinity)));
    const away = each.reduce((sum, n) => sum + n, 0);
    if (Number.isFinite(away)) found.push({ name, away });
  }
  return found
    .sort((a, b) => a.away - b.away)
    .slice(0, max)
    .map((f) => f.name);
}
