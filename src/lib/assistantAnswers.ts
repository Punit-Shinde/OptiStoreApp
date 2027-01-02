import type * as SQLite from 'expo-sqlite';
import type { AssistantStore } from './assistantCommands';
import { topicChoices } from './assistantChoices';
import { findOptions } from './assistantOptions';
import { type Area, type Assistant, assistantFor, knows } from './assistants';
import { findSkill } from './skills';
import { answerQuestion, type AssistantAction, type AssistantAnswer } from './storeAssistant';

/** Sends the owner to the assistant that knows this. The button asks the same question there. */
function handOver(question: string, areas: Area[], store: AssistantStore): AssistantAnswer {
  const other = assistantFor(areas, store.featureFlags);
  return {
    text: `${other.name} knows this. Tap the button to ask it there.`,
    actions: [{ label: `Ask ${other.name}`, type: 'switch', assistant: other.id, question }],
  };
}

const helpOf = (assistant: Assistant, store: AssistantStore): string => {
  const labels = findOptions('', store.featureFlags, assistant)
    .filter((group) => group.title !== 'Web' && group.title !== 'Backup')
    .flatMap((group) => group.options.map((option) => `• ${option.label}`));
  return `I can help with:\n${labels.join('\n')}\n\nType / to see them all with examples.`;
};

/**
 * Answers as one assistant. It uses only its own part of the records: for anything else it offers
 * a button to the assistant that knows, so the owner never gets a plain no.
 */
export async function answerAs(
  assistant: Assistant,
  question: string,
  db: SQLite.SQLiteDatabase,
  store: AssistantStore,
): Promise<AssistantAnswer> {
  const answer = await answerQuestion(question, db, store);
  if (assistant.id === 'store') return answer;
  if (!knows(assistant, answer.areas)) return handOver(question, answer.areas!, store);
  if (answer.isHelp) return { ...answer, text: helpOf(assistant, store) };
  if (answer.isUnsure) {
    return {
      ...answer,
      text: `I did not understand that. I know about: ${assistant.about}`,
      actions: [...topicChoices(store, assistant), ...(answer.actions || []).filter((a) => a.type === 'web')],
    };
  }

  // "Ravi 500" can mean several things. Only those this assistant can save are offered.
  const actions = answer.actions || [];
  const areasOf = (action: AssistantAction) =>
    action.type !== 'ask' ? undefined : (action.areas ?? findSkill(action.question, store.featureFlags)?.skill.areas);
  const mine = actions.filter((action) => knows(assistant, areasOf(action)));
  if (mine.length === actions.length) return answer;
  const isChoice = actions.every((action) => action.type === 'ask' && action.areas);
  if (isChoice) return mine.length ? { ...answer, actions: mine } : handOver(question, areasOf(actions[0])!, store);
  // A next step that another assistant takes, such as collecting udhar after finding weak spots
  return {
    ...answer,
    actions: actions.map((action) => {
      if (action.type !== 'ask' || mine.includes(action)) return action;
      const other = assistantFor(areasOf(action)!, store.featureFlags);
      return { label: action.label, type: 'switch', assistant: other.id, question: action.question };
    }),
  };
}
