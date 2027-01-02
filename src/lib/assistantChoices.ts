import type * as SQLite from 'expo-sqlite';
import { matching, type AssistantStore } from './assistantCommands';
import { moneyGiven, nameAndNumber } from './hinglishCommands';
import type { AssistantAction, AssistantAnswer } from './storeAssistant';
import { closeNames } from './soundsLike';

const MAX_CHOICES = 6;
const choice = (ask: { label: string; question: string }): AssistantAction => ({ ...ask, type: 'ask' });

/** What can be asked about, for a message that names no subject. Only what this store uses. */
export function topicChoices({ featureFlags }: AssistantStore): AssistantAction[] {
  return [
    choice({ label: 'Sales today', question: 'How much did we sell today?' }),
    choice({ label: 'Low stock', question: 'Which items are low on stock?' }),
    ...(featureFlags.enableKhataCRM ? [choice({ label: 'Udhar to get', question: 'Who has udhar pending?' })] : []),
    choice({ label: 'Profit this month', question: 'What is my profit this month?' }),
    ...(featureFlags.enableCashRegister
      ? [choice({ label: 'Cash in drawer', question: 'How much cash is in the drawer?' })]
      : []),
  ];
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
      choices.push(choice({ label: `Got payment from ${name}`, question: `received ${amount} from ${name}${mode}` }));
    choices.push(choice({ label: `Gave udhar to ${name}`, question: `give credit ${amount} to ${name}` }));
  }
  for (const { name } of matching(store.suppliers, who, (s) => s.company || ''))
    choices.push(choice({ label: `Paid supplier ${name}`, question: `pay supplier ${name} ${amount}${mode}` }));
  for (const { name } of matching(staff, who))
    choices.push(choice({ label: `Gave advance to ${name}`, question: `advance ${amount} to ${name}${mode}` }));
  if (!given && !mode && /^\d+$/.test(amount)) {
    for (const { name } of matching(store.products, who, (p) => p.sku)) {
      choices.push(choice({ label: `Add ${amount} ${name}`, question: `add ${amount} ${name}` }));
      choices.push(choice({ label: `Sell ${amount} ${name}`, question: `sell ${amount} ${name}` }));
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
