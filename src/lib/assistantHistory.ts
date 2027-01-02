import type * as SQLite from 'expo-sqlite';
import type { AssistantId } from './assistants';
import type { AssistantAnswer } from './storeAssistant';

export interface ChatEntry {
  question: string;
  answer: AssistantAnswer;
  /** When it was answered. Older chats do not have it. */
  at?: number;
  /** What Local AI understood. Confirming runs this instead of the owner's own words. */
  command?: string;
  /** The attached photo. Kept only while the app is open, not in the saved chat. */
  photo?: string;
}

export interface ChatSummary {
  id: string;
  title: string;
  /** Whose chat it is. Chats from before there were several belong to the Store Assistant. */
  assistant: AssistantId;
  updated_at: number;
}

export const MAX_TITLE = 60;
/** Actions that go out of date, or need a photo that is not saved */
const NOT_SAVED = ['remind', 'order', 'supplierBill', 'productPhoto'];
/** For each assistant */
const MAX_CHATS = 50;
const MAX_ENTRIES = 100;

/** Newest first. Without an assistant it lists the chats of all of them. */
export function listChats(db: SQLite.SQLiteDatabase, assistant?: AssistantId): Promise<ChatSummary[]> {
  return db.getAllAsync<ChatSummary>(
    `SELECT id, title, assistant, updated_at FROM assistant_chats
     WHERE ? IS NULL OR assistant = ? ORDER BY updated_at DESC`,
    [assistant ?? null, assistant ?? null],
  );
}

export async function loadChat(db: SQLite.SQLiteDatabase, id: string): Promise<ChatEntry[]> {
  const row = await db.getFirstAsync<{ entries: string }>('SELECT entries FROM assistant_chats WHERE id = ?', [id]);
  try {
    return row ? JSON.parse(row.entries) : [];
  } catch {
    return [];
  }
}

export async function saveChat(
  db: SQLite.SQLiteDatabase,
  id: string,
  entries: ChatEntry[],
  assistant: AssistantId = 'store',
): Promise<void> {
  const saved = entries.slice(-MAX_ENTRIES).map(({ question, answer, photo, at }) => ({
    at,
    question: !photo ? question : question ? `${question} (with photo)` : 'Photo',
    answer: answer.confirm
      ? // An old change must never be confirmed later from history
        { text: `${answer.text}\nNot confirmed, so nothing was changed.` }
      : { ...answer, actions: answer.actions?.filter((a) => !NOT_SAVED.includes(a.type)) },
  }));
  await db.runAsync(
    `INSERT INTO assistant_chats (id, title, entries, assistant, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET entries = excluded.entries, updated_at = excluded.updated_at`,
    [id, (entries[0].question || 'Photo').slice(0, MAX_TITLE), JSON.stringify(saved), assistant, Date.now()],
  );
  await db.runAsync(
    `DELETE FROM assistant_chats WHERE assistant = ? AND id NOT IN
       (SELECT id FROM assistant_chats WHERE assistant = ? ORDER BY updated_at DESC LIMIT ?)`,
    [assistant, assistant, MAX_CHATS],
  );
}

/** An empty name goes back to the first question. The chat keeps its place in the list. */
export async function renameChat(db: SQLite.SQLiteDatabase, id: string, name: string): Promise<void> {
  const title = name.replace(/\s+/g, ' ').trim() || (await loadChat(db, id))[0]?.question || 'Chat';
  await db.runAsync('UPDATE assistant_chats SET title = ? WHERE id = ?', [title.slice(0, MAX_TITLE), id]);
}

export async function deleteChat(db: SQLite.SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM assistant_chats WHERE id = ?', [id]);
}
