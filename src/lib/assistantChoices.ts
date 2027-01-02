import type * as SQLite from 'expo-sqlite';
import { type Area, type Assistant, knows, STORE } from './assistants';
import { matching, type AssistantStore } from './assistantCommands';
import { moneyGiven, nameAndNumber } from './hinglishCommands';
import type { AssistantAction, AssistantAnswer } from './storeAssistant';
import { closeNames } from './soundsLike';

const MAX_CHOICES = 6;
const choice = (ask: { label: string; question: string; areas?: Area[] }): AssistantAction => ({ ...ask, type: 'ask' });

/** What can be asked about, for a message that names no subject. Only what this store uses. */
export function topicChoices({ featureFlags }: AssistantStore, assistant: Assistant = STORE): AssistantAction[] {
  // Too many for the Store Assistant, which knows all of them
  const more = assistant.id !== 'store';
  const topics: Parameters<typeof choice>[0][] = [
    { label: 'Sales today', question: 'How much did we sell today?', areas: ['bills', 'business'] },
    { label: 'Low stock', question: 'Which items are low on stock?', areas: ['stock'] },
    ...(featureFlags.enableKhataCRM
      ? [{ label: 'Udhar to get', question: 'Who has udhar pending?', areas: ['khata' as const] }]
      : []),
    ...(more
      ? [
          { label: 'Supplier dues', question: 'How much do I owe suppliers?', areas: ['khata' as const] },
          { label: 'Staff today', question: 'Which staff are present today?', areas: ['staff' as const] },
          { label: 'Expenses this month', question: 'How much did I spend this month?', areas: ['cash' as const] },
        ]
      : []),
    { label: 'Profit this month', question: 'What is my profit this month?', areas: ['business'] },
    ...(featureFlags.enableCashRegister
      ? [{ label: 'Cash in drawer', question: 'How much cash is in the drawer?', areas: ['cash' as const] }]
      : []),
  ];
  return topics
    .filter((topic) => knows(assistant, topic.areas))
    .map(({ label, question }) => choice({ label, question }));
}

/** A name and an amount without saying what happened: the owner picks. Null when the message is not that. */
export async function amountChoices(
  question: string,
  db: SQLite.SQLiteDatabase,
  store: AssistantStore,
): Promise<AssistantAnswer | null> {
  const text = question
    .replace(/₹|\brs\.?(?=\s|\d)|\brupees?\b/gi, ' ')
    .replace(/(\d),(?=\d{2,3}\b)/g, '$1')
    .replace(/[?!.\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const given = moneyGiven(text);
  const said = given ?? nameAndNumber(text);
  // The number may be part of a product's name
  if (!said || !(Number(said.amount) > 0) || (!given && matching(store.products, text, (p) => p.sku).length))
    return null;

  const { who, amount } = said;
  const mode = said.mode && ` ${said.mode}`;
  const staff = await db.getAllAsync<{ name: string }>('SELECT name FROM staff WHERE is_active = 1');
  const choices: AssistantAction[] = [];
  for (const { name } of matching(store.customers, who)) {
    if (!given)
      choices.push(
        choice({
          label: `Got payment from ${name}`,
          question: `received ${amount} from ${name}${mode}`,
          areas: ['khata'],
        }),
      );
    choices.push(
      choice({ label: `Gave udhar to ${name}`, question: `give credit ${amount} to ${name}`, areas: ['khata'] }),
    );
  }
  for (const { name } of matching(store.suppliers, who, (s) => s.company || ''))
    choices.push(
      choice({ label: `Paid supplier ${name}`, question: `pay supplier ${name} ${amount}${mode}`, areas: ['khata'] }),
    );
  for (const { name } of matching(staff, who))
    choices.push(
      choice({ label: `Gave advance to ${name}`, question: `advance ${amount} to ${name}${mode}`, areas: ['staff'] }),
    );
  if (!given && !mode && /^\d+$/.test(amount)) {
    for (const { name } of matching(store.products, who, (p) => p.sku)) {
      choices.push(choice({ label: `Add ${amount} ${name}`, question: `add ${amount} ${name}`, areas: ['stock'] }));
      choices.push(choice({ label: `Sell ${amount} ${name}`, question: `sell ${amount} ${name}`, areas: ['bills'] }));
    }
  }
  if (choices.length) {
    // Two records can have the same name
    const unique = choices.filter((c, i) => choices.findIndex((other) => other.label === c.label) === i);
    return { text: 'What do you want to save?', actions: unique.slice(0, MAX_CHOICES) };
  }
  if (!given) return null;
  const people = [...store.customers, ...store.suppliers, ...staff].map((p) => p.name);
  return {
    text: `I could not find anyone called "${who}". Nothing was changed.`,
    actions: closeNames(who, people).map((name) =>
      choice({ label: name, question: `${name} ko ${amount} diye${mode}` }),
    ),
  };
}
