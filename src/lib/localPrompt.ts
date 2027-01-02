import type { AppFeatureFlags } from './businessConfig';
import { ASSISTANT_OPTIONS, findOptions } from './assistantOptions';
import { type Assistant, openAssistants, STORE } from './assistants';
import { type ReplyStyle, styleOf } from './aiSettings';
import { WRITE_VERB } from './assistantCommands';

/**
 * What the on-device model is told, and how its reply is read. The model never sees the records:
 * it only turns the owner's words into a request that the store assistant looks up or asks to confirm.
 */

/** A safe guess, since the engine does not count tokens for us. Hindi letters cost far more than English. */
export function estimateTokens(text: string): number {
  const plain = text.replace(/[^\x00-\x7f]/g, '').length;
  return Math.ceil(plain / 3.5 + (text.length - plain) * 1.5);
}

export function clip(text: string, tokens: number): string {
  let end = text.length;
  while (end > 0 && estimateTokens(text.slice(0, end)) > tokens) end = Math.floor(end * 0.8);
  return end < text.length ? `${text.slice(0, end)}...` : text;
}

/** Keeps the end of the text instead of its start */
export function clipStart(text: string, tokens: number): string {
  let start = 0;
  while (start < text.length && estimateTokens(text.slice(start)) > tokens)
    start += Math.ceil((text.length - start) * 0.2);
  return start ? `...${text.slice(start)}` : text;
}

export interface PastTurn {
  question: string;
  answer: string;
}

const EXAMPLES: [string, string][] = [
  ['aaj kitna bika', 'How much did we sell today?'],
  ['Sunil ne 300 cash diye', 'received 300 from Sunil cash'],
  ['Sunil ko 300 udhar do', 'give credit 300 to Sunil'],
];

export interface PromptOptions {
  style?: ReplyStyle;
  /** The owner's own notes about the shop */
  notes?: string;
  /** The most tokens the instructions may take. Notes go in first, then the newest part of the chat. */
  room?: number;
}

export function buildPrompt(
  flags: AppFeatureFlags,
  past: PastTurn[],
  assistant: Assistant = STORE,
  { style = 'normal', notes = '', room = Infinity }: PromptOptions = {},
): string {
  const isStore = assistant.id === 'store';
  const others = openAssistants(flags).filter((a) => a.id !== 'store' && a.id !== assistant.id);
  const requests = findOptions('', flags, assistant)
    .filter((group) => group.title !== 'Web' && group.title !== 'Calculator')
    .flatMap((group) => group.options.map((o) => o.example || o.insert));
  const base = [
    `You are ${isStore ? 'OptiStore Assistant' : `the ${assistant.name}`}, a helper inside an Indian shop app. The owner writes English, Hindi or Hinglish.`,
    ...(assistant.expertise ? [assistant.expertise] : []),
    "If the message is about this shop's stock, prices, bills, sales, money, udhar, suppliers or staff, reply with one line only:",
    'STORE: <request>',
    "Copy one of these forms and put in the owner's own names and numbers. Never add a name, number or payment mode the owner did not say.",
    requests.join('\n'),
    // Another assistant takes these, so the same form still has to come out
    ...(isStore
      ? []
      : [
          `For ${others.map((a) => a.about.toLowerCase()).join('; ')}: reply STORE: and the message in simple English.`,
        ]),
    'Examples:',
    ...EXAMPLES.map(([said, request]) => `${said} -> STORE: ${request}`),
    `For anything else, give practical advice in the owner's language. ${styleOf(style).expertise}`,
    'You cannot see the records, so never state a figure about this shop. Never say which AI model you are.',
  ].join('\n');
  let left = room - estimateTokens(base);
  const about = notes && left > 40 ? `\nAbout this shop: ${clip(notes.replace(/\s+/g, ' '), left - 20)}` : '';
  left -= estimateTokens(about) + 10;
  const earlier: string[] = [];
  for (const turn of [...past].reverse()) {
    const text = `Owner: ${clip(turn.question, 50)}\nYou: ${clip(turn.answer, 60)}`;
    left -= estimateTokens(text) + 1;
    if (left < 0) break;
    earlier.unshift(text);
  }
  return base + about + (earlier.length ? `\nEarlier in this chat:\n${earlier.join('\n')}` : '');
}

const withoutThinking = (raw: string) => raw.replace(/<think>[\s\S]*?(<\/think>|$)/gi, '');
const STORE_LINE = /(?:^|\n)[\s`*"]*STORE\s*:\s*([^\n]*)/i;

/** The finished reply: either a request for the store records, or plain advice */
export function readReply(raw: string): { command?: string; text: string } {
  const reply = withoutThinking(raw).trim();
  const line = reply.match(STORE_LINE);
  if (!line) return { text: reply };
  return { command: line[1].replace(/<\/?request>/gi, '').replace(/^[\s`*"<]+|[\s`*">]+$/g, ''), text: '' };
}

/** What can be shown while the reply is still arriving. A request for the records is never shown. */
export function visibleReply(raw: string): string {
  const reply = withoutThinking(raw)
    .replace(/<[a-z]*$/i, '')
    .trimStart();
  const at = reply.search(STORE_LINE);
  const shown = at >= 0 ? reply.slice(0, at) : reply;
  // The last line may still turn into "STORE:"
  const lineStart = shown.lastIndexOf('\n') + 1;
  const lastLine = shown
    .slice(lineStart)
    .replace(/[\s`*":]/g, '')
    .toUpperCase();
  return 'STORE'.startsWith(lastLine) ? shown.slice(0, lineStart).trimEnd() : shown;
}

const words = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}.]+/u)
    .map((w) => w.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean);

const KNOWN = new Set(
  words(
    ASSISTANT_OPTIONS.flatMap((g) => g.options.map((o) => `${o.label} ${o.insert}`)).join(' ') +
      ' a an at by in on to from for of the is are was has have did do does we i my our you who what which how much many show' +
      ' per this last week weeks day days year today yesterday stock wholesale retail selling cost level gst phone' +
      ' limit credit absent half full present monthly daily owe owes pending dues udhar cash upi bank and with total sales profit' +
      ' expenses expense top best sellers walk',
  ),
);

const MODES: [RegExp, RegExp][] = [
  [/\bcash$/i, /\b(cash|naka?d|nagad)\b|नकद|कैश/i],
  [/\bupi$/i, /\b(upi|online|gpay|google pay|phone ?pe|paytm|bhim|qr)\b|यूपीआई/i],
  [/\bbank$/i, /\b(bank|neft|imps|rtgs|cheque|transfer)\b|बैंक/i],
];

/**
 * Checks the model's request against what was really said, as a small model can copy a name or an
 * amount from its instructions. Returns the request to run, or null when part of it was made up.
 * `names` may also hold earlier answers, so "give him 200 more" can use a name the app showed.
 */
export function groundCommand(command: string, said: string, names = ''): string | null {
  let request = command.trim();
  if (!request) return null;
  const isChange = WRITE_VERB.test(request);
  if (isChange) {
    // Without a payment mode the store assistant asks for it
    const madeUp = MODES.find(([mode, spoken]) => mode.test(request) && !spoken.test(said));
    if (madeUp) request = request.replace(/\s*(?:\b(?:by|in|via|with)\s+)?\S+$/, '');
  }
  const plainSaid = said.toLowerCase().replace(/(\d),(?=\d)/g, '$1');
  const numbers = new Set((plainSaid.match(/\d+(?:\.\d+)?/g) || []).map(Number));
  for (const [, n, unit] of plainSaid.matchAll(/(\d+(?:\.\d+)?)\s*(k|hazaa?r|thousand|lakhs?|lacs?|sau|hundred)\b/g)) {
    numbers.add(Number(n) * (/^(k|haz|th)/.test(unit) ? 1000 : /^la/.test(unit) ? 100000 : 100));
  }
  // The assistant changes one unit when no number was given, and the owner sees it on the confirm card
  if (/\b(ek|one|a|an)\b/.test(plainSaid)) numbers.add(1);
  const heard = words(`${plainSaid} ${names.toLowerCase()}`);
  const checked = isChange ? request : request.replace(/\b(last|top|best) \d+\b/gi, '');
  for (const word of words(checked.replace(/(\d),(?=\d)/g, '$1'))) {
    if (/^\d+(\.\d+)?$/.test(word)) {
      if (!numbers.has(Number(word))) return null;
    } else if (!KNOWN.has(word)) {
      const isHeard = heard.some(
        (h) => h === word || (h.length > 2 && word.length > 2 && (h.startsWith(word) || word.startsWith(h))),
      );
      if (!isHeard) return null;
    }
  }
  return request;
}
