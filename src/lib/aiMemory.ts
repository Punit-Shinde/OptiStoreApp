import type * as SQLite from 'expo-sqlite';
import type { ChatEntry } from './assistantHistory';

/** How much of the chat an AI model is told, in pairs of a question and its answer */
export const LOCAL_MEMORY = [0, 3, 5];
/** How long chats are kept, in days. 0 is always. */
export const KEEP_DAYS = [7, 30, 90, 0];
export const MAX_NOTES = 300;

const DAY = 86_400_000;

/** The part of the chat a model may be told: the newest pairs, after the last time its memory was cleared */
export function remembered(thread: ChatEntry[], pairs: number, clearedAt: number): ChatEntry[] {
  if (pairs <= 0) return [];
  return thread.filter((entry) => !clearedAt || (entry.at ?? 0) > clearedAt).slice(-pairs);
}

/** Chats not used for this many days */
export async function countOldChats(db: SQLite.SQLiteDatabase, days: number, now = Date.now()): Promise<number> {
  if (!days) return 0;
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM assistant_chats WHERE updated_at < ?',
    [now - days * DAY],
  );
  return row?.count || 0;
}

export async function deleteOldChats(db: SQLite.SQLiteDatabase, days: number, now = Date.now()): Promise<void> {
  if (days) await db.runAsync('DELETE FROM assistant_chats WHERE updated_at < ?', [now - days * DAY]);
}

export async function countChats(db: SQLite.SQLiteDatabase): Promise<number> {
  return (await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM assistant_chats'))?.count || 0;
}

export const deleteAllChats = (db: SQLite.SQLiteDatabase) => db.runAsync('DELETE FROM assistant_chats');
