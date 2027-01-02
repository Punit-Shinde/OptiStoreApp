import type * as SQLite from 'expo-sqlite';
import { ASSISTANTS, type AssistantId } from './assistants';
import { logAuditEvent } from './db';

/** The changes the owner confirmed in an assistant */

const EVENT = 'ASSISTANT_CHANGE';
const MAX_SHOWN = 100;
const MAX_RESULT = 300;

export interface AiChange {
  id: string;
  /** What the assistant said after saving. Empty for changes from before this was kept. */
  result: string;
  /** What was asked. Empty for a photo without words. */
  command: string;
  assistant?: AssistantId;
  at: number;
}

export const logAiChange = (command: string, result: string, assistant: AssistantId) =>
  logAuditEvent(EVENT, { command, result: result.slice(0, MAX_RESULT), assistant });

/** A damaged row still shows that something was changed, and when */
function readPayload(payload: string): Pick<AiChange, 'result' | 'command' | 'assistant'> {
  let found: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(payload);
    if (parsed && typeof parsed === 'object') found = parsed;
  } catch {}
  const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
  return {
    result: text(found.result),
    command: text(found.command),
    assistant: ASSISTANTS.find(({ id }) => id === found.assistant)?.id,
  };
}

/** Newest first */
export async function listAiChanges(db: SQLite.SQLiteDatabase): Promise<AiChange[]> {
  const rows = await db.getAllAsync<{ id: string; payload: string; created_at: number }>(
    'SELECT id, payload, created_at FROM audit_events WHERE event_type = ? ORDER BY created_at DESC, rowid DESC LIMIT ?',
    [EVENT, MAX_SHOWN],
  );
  return rows.map(({ id, payload, created_at }) => ({ id, ...readPayload(payload), at: created_at }));
}
