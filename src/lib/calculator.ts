/** Works out a sum the owner types, such as "2500 + 18%". The result is exact, as it uses whole-number fractions. */

interface Value {
  top: bigint;
  /** Never zero or less */
  bottom: bigint;
  /** "18%" on its own. Added to or taken from a number, it is that part of the number. */
  isPercent: boolean;
}
type Token = { kind: 'number'; value: Value; text: string } | { kind: 'sign'; text: string };

class NotASum extends Error {}
class DividedByZero extends Error {}

const ZERO = BigInt(0);
const HUNDRED = BigInt(100);
const MAX_LENGTH = 300;
const powerOfTen = (places: number) => BigInt(`1${'0'.repeat(places)}`);

const NUMBER = /^(\d{1,3}(?:,\d{2,3})*,\d{3}|\d+)?(\.\d+)?(?![\d,.])(?:\s*(k|thousand|haza+r|la(?:kh|c)s?|crores?)\b)?/;
const UNIT = (word: string) => powerOfTen(/^l/.test(word) ? 5 : /^c/.test(word) ? 7 : 3);

const BEFORE = /^(?:please )?(?:calculate|calc|what is|what's|whats|how much is|kitna hota hai|kitna hoga|=)\s*/;
const AFTER =
  /\s*(?:(?:kitn[aei] (?:hota|hote|hoti|hoga|hua|hue) ?(?:hai|hain)?|kitn[aei] (?:hai|hain)|equals|=)[\s?]*|[?!.\s]+)$/;
const WORDS: [RegExp, string][] = [
  [/₹|\brs\.?(?=\s|\d)|\brupees?\b|\/-(?=\s|\)|$)/g, ' '],
  [/\bper ?cent\b|\bpratishat\b/g, '%'],
  [/\bplus\b/g, '+'],
  [/\bminus\b|[−–—]/g, '-'],
  [/\b(?:multiplied by|times|into)\b|[×✕]/g, '*'],
  // "3x4" is a sum, "3D" and "x" in a name are not
  [/(?<=[\d)%\s])x(?=[\s\d(.-])/g, '*'],
  [/\bdivided by\b|÷/g, '/'],
];

/** Dates, phone numbers and bill numbers are also written with - and / */
function isOtherNumber(text: string, isAsked: boolean): boolean {
  const isDay = (day: string, month: string) => Number(day) <= 31 && Number(month) <= 12 && Number(month) > 0;
  const date = text.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{4}|\d{2}))?$/);
  if (date && (!isAsked || date[3]?.length === 4) && (isDay(date[1], date[2]) || isDay(date[2], date[1]))) return true;
  if (/^(?:19|20)\d\d([-/.])\d{1,2}\1\d{1,2}$/.test(text)) return true;
  if (/^\+?[\d-]+$/.test(text)) {
    const digits = text.replace(/\D/g, '');
    const parts = text.split('-').length;
    if (parts > 2 && digits.length >= 10 && digits.length <= 13) return true;
    if (/^\+?91-?[6-9]\d{9}$/.test(text) || (/^[6-9]\d{4}-\d{5}$/.test(text) && !text.endsWith('00'))) return true;
  }
  if (isAsked) return false;
  // A financial year, and a bill number that starts with one
  const year = text.match(/^(?:20)?(\d\d)-(\d\d)(?:\/\d+)?$/);
  return !!year && Number(year[2]) === Number(year[1]) + 1;
}

function readTokens(text: string): Token[] {
  const tokens: Token[] = [];
  let rest = text.trim();
  while (rest) {
    const found = rest.match(NUMBER);
    if (found?.[1] || found?.[2]) {
      const [all, whole = '0', part = '', unit] = found;
      // "007" is a code, not an amount
      if (/^0\d/.test(whole)) throw new NotASum();
      const digits = part.slice(1);
      const top = BigInt(whole.replace(/,/g, '') + digits) * (unit ? UNIT(unit) : BigInt(1));
      const value = { top, bottom: powerOfTen(digits.length), isPercent: false };
      tokens.push({ kind: 'number', value, text: show(value).text });
      rest = rest.slice(all.length);
    } else {
      const sign = rest.match(/^(?:of\b|[-+*/()%])/)?.[0];
      if (!sign) throw new NotASum();
      tokens.push({ kind: 'sign', text: sign });
      rest = rest.slice(sign.length);
    }
    rest = rest.trimStart();
  }
  return tokens;
}

const times = (a: Value, b: Value): Value => ({ top: a.top * b.top, bottom: a.bottom * b.bottom, isPercent: false });
const plus = (a: Value, b: Value, isPercent: boolean): Value => ({
  top: a.top * b.bottom + b.top * a.bottom,
  bottom: a.bottom * b.bottom,
  isPercent,
});
const minus = (a: Value): Value => ({ ...a, top: -a.top });

function workOut(tokens: Token[]): Value {
  let at = 0;
  const take = (...signs: string[]): string | null => {
    const token = tokens[at];
    if (token?.kind !== 'sign' || !signs.includes(token.text)) return null;
    at++;
    return token.text;
  };

  function sum(): Value {
    let left = product();
    for (let sign = take('+', '-'); sign; sign = take('+', '-')) {
      const next = product();
      const right = sign === '-' ? minus(next) : next;
      left =
        right.isPercent && !left.isPercent
          ? plus(left, times(left, right), false)
          : plus(left, right, left.isPercent && right.isPercent);
    }
    return left;
  }
  function product(): Value {
    let left = one();
    for (let sign = take('*', '/'); sign; sign = take('*', '/')) {
      const right = one();
      if (sign === '/' && right.top === ZERO) throw new DividedByZero();
      const flip = right.top < ZERO ? -1 : 1;
      left = times(
        left,
        sign === '*' ? right : { top: right.bottom * BigInt(flip), bottom: right.top * BigInt(flip), isPercent: false },
      );
    }
    return left;
  }
  function one(): Value {
    if (take('-')) return minus(one());
    if (take('+')) return one();
    let value: Value;
    if (take('(')) {
      value = sum();
      if (!take(')')) throw new NotASum();
    } else {
      const token = tokens[at++];
      if (token?.kind !== 'number') throw new NotASum();
      value = token.value;
    }
    if (take('%')) {
      if (value.isPercent) throw new NotASum();
      value = { top: value.top, bottom: value.bottom * HUNDRED, isPercent: true };
      if (take('of')) return times(value, one());
    }
    return value;
  }

  const result = sum();
  if (at < tokens.length) throw new NotASum();
  return result;
}

/** 125000 as 1,25,000 */
const grouped = (digits: string) => digits.replace(/(\d)(?=(?:\d\d)*\d{3}$)/g, '$1,');

function show({ top: signed, bottom, isPercent }: Value): { text: string; isRounded: boolean } {
  const isNegative = signed < ZERO;
  const top = (isNegative ? -signed : signed) * (isPercent ? HUNDRED : BigInt(1));
  let places = 0;
  while (places < 6 && (top * powerOfTen(places)) % bottom !== ZERO) places++;
  const isRounded = (top * powerOfTen(places)) % bottom !== ZERO;
  if (isRounded) {
    places = 2;
    if (top < bottom) {
      // A small number keeps its first four figures
      places = 4;
      while (top * powerOfTen(places - 3) < bottom) places++;
    }
  }
  const scaled = (top * powerOfTen(places) * BigInt(2) + bottom) / (bottom * BigInt(2));
  const digits = scaled.toString().padStart(places + 1, '0');
  const whole = grouped(digits.slice(0, digits.length - places));
  const part = digits.slice(digits.length - places).replace(/0+$/, '');
  return {
    text: `${isNegative ? '-' : ''}${whole}${places && part ? `.${part}` : ''}${isPercent ? '%' : ''}`,
    isRounded,
  };
}

function write(tokens: Token[]): string {
  const isValueEnd = (token?: Token) =>
    !!token && (token.kind === 'number' || token.text === ')' || token.text === '%');
  return tokens
    .map((token, i) => {
      if (token.kind === 'number' || '()%'.includes(token.text)) return token.text;
      if (!isValueEnd(tokens[i - 1])) return token.text;
      return ` ${{ '*': '×', '/': '÷' }[token.text] ?? token.text} `;
    })
    .join('');
}

const isInName = (text: string, name: string) => {
  const at = name.toLowerCase().indexOf(text);
  return at >= 0 && !/[\p{L}\p{N}]/u.test(`${name[at - 1] ?? ''}${name[at + text.length] ?? ''}`);
};

/**
 * The answer to a sum, or null when the message is not one. `names` are product names and bill numbers:
 * "10x20" is a product when the shop sells it, unless the owner asks to calculate.
 */
export function calculate(message: string, names: string[] = []): string | null {
  const said = message.trim().toLowerCase().replace(/\s+/g, ' ');
  if (said.length > MAX_LENGTH || !/\d/.test(said)) return null;
  const withoutStart = said.replace(BEFORE, '');
  const isAsked = withoutStart !== said || /[a-z=][\s?]*$/.test(said.match(AFTER)?.[0] ?? '');
  const sum = withoutStart.replace(AFTER, '').trim();
  if (isOtherNumber(sum, isAsked) || (!isAsked && names.some((name) => isInName(sum, name)))) return null;
  const text = WORDS.reduce((all, [word, sign]) => all.replace(word, sign), sum)
    // "2500 ka 18%"
    .replace(/^([\d,.]+) (?:ka|ke|ki) ([\d.]+ ?%)$/, '$2 of $1');
  try {
    const tokens = readTokens(text);
    const value = workOut(tokens);
    const isSum = tokens.some(
      (token, i) => i > 0 && token.kind === 'sign' && (token.text === 'of' || '+-*/'.includes(token.text)),
    );
    if (!isSum || tokens.filter((token) => token.kind === 'number').length < 2) return null;
    const result = show(value);
    const line = `${write(tokens)} = ${result.text}`;
    return result.isRounded ? `${line} (rounded)` : line;
  } catch (err) {
    if (err instanceof DividedByZero) return 'A number cannot be divided by 0.';
    if (!(err instanceof NotASum)) throw err;
    const isOnlySigns = /^[\d\s.,%()+*/-]+$/.test(text);
    return isOnlySigns && (isAsked ? /[-+*/%]/.test(text) : /[\d)%]\s*[+*]/.test(text))
      ? 'I could not work out this sum. Write it like this: 2500 + 18%'
      : null;
  }
}
