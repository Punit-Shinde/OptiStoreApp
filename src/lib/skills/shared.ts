import { matching, type AssistantStore } from '../assistantCommands';
import { closeNames } from '../soundsLike';
import type { Customer } from '../store';
import type { AssistantAnswer } from '../storeAssistant';
import { cleanIndianPhoneNumber } from '../messaging';

export const DAY = 86_400_000;

export const bullets = (rows: string[], max = rows.length) =>
  rows
    .slice(0, max)
    .map((row) => `• ${row}`)
    .join('\n') + (rows.length > max ? `\n...and ${rows.length - max} more` : '');

export const shortDate = (time: number) =>
  new Date(time).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** Midnight, this many days from today */
export const dayStart = (offset = 0, now = new Date()) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset).getTime();

/** Staff and contacts saved without a number hold zeros */
export const hasPhone = (phone: string) => /^[1-9]\d{9}$/.test(cleanIndianPhoneNumber(phone || ''));

/** The one customer meant, or a question that lets the owner pick. `ask` writes the message again with a name. */
export function pickCustomer(
  store: AssistantStore,
  who: string,
  ask: { question: (name: string) => string },
): { customer: Customer } | { answer: AssistantAnswer } {
  const choices = (names: string[]) =>
    names.slice(0, 6).map((name) => ({ label: name, type: 'ask' as const, question: ask.question(name) }));
  const found = matching(store.customers, who);
  if (found.length === 1) return { customer: found[0] };
  const names = [...new Set(found.map((c) => c.name))];
  if (names.length === 1)
    return { answer: { text: `More than one customer is called "${names[0]}". Please open Khata to see both.` } };
  if (names.length) return { answer: { text: 'Which customer do you mean?', actions: choices(names) } };
  const close = closeNames(
    who,
    store.customers.map((c) => c.name),
  );
  return { answer: { text: `I could not find a customer called "${who}".`, actions: choices(close) } };
}
