/**
 * Hinglish says the verb last: "Ravi ne 200 cash diye". The commands are read with the verb first:
 * "received 200 from Ravi cash". This turns one into the other. Nothing is saved before the owner confirms.
 */

const N = '(\\d+(?:\\.\\d+)?)';
const GAVE = '(?:de )?(?:diya|diye|di|do|dena|de|dedo)';
const DONE = '(?: (?:karo|kar do|kar|do|kar diya|karna))?';
const ADD = '(?:add|jodo|jod do|daalo|dalo)';
const REMOVE = '(?:hatao|hata do|nikalo|remove|hatao do)';
const SELL = '(?:becho|becha|bech|bech diya|sell)';
const SPENT = 'kharch[ae]?(?: (?:hua|hue|kiya|kiye|add))?';
const MODE = /\s*\b(cash|upi|bank)(?: (?:se|mein|me))?\b/i;

const RULES: [RegExp, (...parts: string[]) => string][] = [
  [new RegExp(`^(.+?) ko ${N} (?:ka |ki )?udhar(?: ${GAVE})?$`), (who, n) => `give credit ${n} to ${who}`],
  [new RegExp(`^(.+?) ko udhar ${N}(?: ${GAVE})?$`), (who, n) => `give credit ${n} to ${who}`],
  [new RegExp(`^(.+?) ko ${N} (?:ka |ki )?advance(?: ${GAVE})?$`), (who, n) => `advance ${n} to ${who}`],
  [new RegExp(`^(.+?) ko advance ${N}(?: ${GAVE})?$`), (who, n) => `advance ${n} to ${who}`],
  [new RegExp(`^(.+?) ne ${N} (?:${GAVE}|jama (?:kiya|kiye|karaye))$`), (who, n) => `received ${n} from ${who}`],
  [new RegExp(`^(.+?) se ${N} (?:mila|mile|aaya|aaye|liya|liye)$`), (who, n) => `received ${n} from ${who}`],
  [new RegExp(`^(.+?) ko (\\d+) (?:pcs )?(.+?) ${SELL}${DONE}$`), (who, n, item) => `sell ${n} ${item} to ${who}`],
  [new RegExp(`^(\\d+) (?:pcs )?(.+?) ${SELL}${DONE}$`), (n, item) => `sell ${n} ${item}`],
  [new RegExp(`^(\\d+) (?:pcs )?(.+?) (?:stock mein )?${ADD}${DONE}$`), (n, item) => `add ${n} ${item}`],
  [new RegExp(`^(.+?) (?:mein |ka |ke )?(\\d+) (?:pcs )?(?:stock )?${ADD}${DONE}$`), (item, n) => `add ${n} ${item}`],
  [new RegExp(`^(\\d+) (?:pcs )?(.+?) (?:stock se )?${REMOVE}${DONE}$`), (n, item) => `remove ${n} ${item}`],
  [new RegExp(`^(.+?) (?:se |ka |ke )?(\\d+) (?:pcs )?${REMOVE}${DONE}$`), (item, n) => `remove ${n} ${item}`],
  [new RegExp(`^${N} (.+?) (?:ka|ke|ki|par|pe) ${SPENT}${DONE}$`), (n, what) => `add expense ${n} ${what}`],
  [
    new RegExp(`^(.+?) (?:ka|ke|ki|par|pe|mein) ${N} (?:ka )?${SPENT}${DONE}$`),
    (what, n) => `add expense ${n} ${what}`,
  ],
  [new RegExp(`^(.+?) (?:ka|ke|ki|par|pe) kharcha ${N}$`), (what, n) => `add expense ${n} ${what}`],
  [new RegExp(`^kharcha ${N} (.+)$`), (n, what) => `add expense ${n} ${what}`],
  [
    /^(?:aaj )?(.+?)(?: ko)?(?: aaj)?(?: ko)? (present|absent|half ?day) (?:karo|kar do|lagao|laga do|mark karo|mark)$/,
    (who, status) => `mark ${who} ${status}`,
  ],
];

export function fromHinglish(text: string): string {
  const mode = text.match(MODE)?.[1].toLowerCase();
  const rest = mode ? text.replace(MODE, '').trim() : text;
  for (const [pattern, write] of RULES) {
    const found = rest.match(new RegExp(pattern.source, 'i'));
    if (!found) continue;
    const command = write(...found.slice(1));
    return mode && !/^(give credit|mark|add \d|remove)/.test(command) ? `${command} ${mode}` : command;
  }
  return text;
}

/** "Ravi ko 500 diye": money went out, but not why */
export function moneyGiven(text: string): { who: string; amount: string; mode: string } | null {
  const mode = text.match(MODE)?.[1].toLowerCase() ?? '';
  const found = text.replace(MODE, '').match(new RegExp(`^(.+?) ko ${N} ${GAVE}$`, 'i'));
  return found && { who: found[1], amount: found[2], mode };
}

/** "Ravi 500" or "500 Ravi": a name and a number, and nothing else */
export function nameAndNumber(text: string): { who: string; amount: string; mode: string } | null {
  const mode = text.match(MODE)?.[1].toLowerCase() ?? '';
  const rest = text.replace(MODE, '').trim();
  const last = rest.match(new RegExp(`^(.+?) ${N}$`));
  const first = last ? null : rest.match(new RegExp(`^${N} (.+)$`));
  const who = last?.[1] ?? first?.[2] ?? '';
  const amount = last?.[2] ?? first?.[1] ?? '';
  // "top 5" and "bill 12" are questions, and ten digits are a phone number
  if (!who || /^(?:top|best|last|bill|invoice)(?: (?:no|number))?$/i.test(who) || amount.length > 8) return null;
  return { who, amount, mode };
}
