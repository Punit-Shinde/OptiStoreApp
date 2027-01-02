import type { AiSettings } from './aiSettings';
import { remembered } from './aiMemory';
import type { ChatEntry } from './assistantHistory';
import type { Assistant } from './assistants';
import type { AppFeatureFlags } from './businessConfig';
import { localReply, noteAppAnswer, type Model } from './localAI';
import { clipStart, groundCommand } from './localPrompt';
import { findSkill } from './skills';
import type { AssistantAnswer } from './storeAssistant';
import { spokenNumbersToDigits } from './voiceInput';

const NOT_SURE: AssistantAnswer = {
  text: 'I was not sure what you meant, so nothing was changed. Please say it again with the full name and amount, such as "received 200 from Ravi cash".',
};

export interface LocalQuestion {
  question: string;
  model: Model;
  chatId: string;
  thread: ChatEntry[];
  settings: Pick<AiSettings, 'localMemory' | 'memoryClearedAt'>;
  flags: AppFeatureFlags;
  assistant: Assistant;
  /** The assistant's own answer, from the records and without a model */
  answerFor: (question: string) => Promise<AssistantAnswer>;
  /** What is written so far. Called with no text when the model starts. */
  onText: (text: string) => void;
}

/** The model works out what is meant. The figures always come from the records, never from the model. */
export async function answerWithLocal({
  question,
  model,
  chatId,
  thread,
  settings,
  flags,
  assistant,
  answerFor,
  onText,
}: LocalQuestion): Promise<Pick<ChatEntry, 'answer' | 'command'>> {
  const spoken = spokenNumbersToDigits(question);
  // A message the assistant already knows needs no model
  const known = await answerFor(spoken);
  const isKnown =
    findSkill(spoken, flags) ||
    known.isSum ||
    known.actions?.some((a) => a.type === 'switch') ||
    known.source === 'stock levels' ||
    known.confirm ||
    known.actions?.some((a) => a.type === 'ask');
  if (isKnown && !known.isUnsure) {
    noteAppAnswer(question, known.text);
    return { answer: known, command: spoken };
  }
  onText('');
  const recent = remembered(thread, settings.localMemory, settings.memoryClearedAt);
  let reply;
  try {
    reply = await localReply({
      model,
      question,
      chatId,
      // To go on with a reply that was cut short, the model needs its end
      past: recent.map(({ question: asked, answer }) => ({
        question: asked,
        answer: answer.isCut ? clipStart(answer.text, 50) : answer.text,
      })),
      flags,
      assistant,
      onText,
    });
  } catch (err) {
    console.warn('[StoreAssistant] Local AI could not answer:', err);
    const answer = known.isUnsure
      ? {
          ...known,
          text: 'Local AI could not answer, and the Store Assistant did not understand this. Say it in other words, or pick one below.',
        }
      : { ...known, text: `Local AI could not answer, so this is from the Store Assistant.\n\n${known.text}` };
    noteAppAnswer(question, known.text);
    return { answer, command: spoken };
  }
  if (reply.isStopped) return { answer: { text: reply.text ? `${reply.text}\n\n(Stopped)` : 'Stopped.' } };
  if (reply.command === undefined) {
    return {
      answer: {
        text: reply.text,
        source: `${model.name}, general advice, not your records`,
        ...(reply.isCut && { isCut: true }),
      },
    };
  }
  const said = [...recent.map((e) => spokenNumbersToDigits(e.question)), spoken].join('\n');
  const command = groundCommand(reply.command, said, recent.map((e) => e.answer.text).join('\n'));
  const answer = command ? await answerFor(command) : { ...NOT_SURE, actions: known.actions };
  noteAppAnswer('', answer.text);
  return command ? { answer: { ...answer, text: `Understood as: ${command}\n\n${answer.text}` }, command } : { answer };
}
