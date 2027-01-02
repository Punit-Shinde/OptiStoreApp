import type * as SQLite from 'expo-sqlite';
import type { Area } from '../assistants';
import type { AssistantStore } from '../assistantCommands';
import type { AppFeatureFlags } from '../businessConfig';
import type { AssistantAnswer } from '../storeAssistant';

export interface SkillInput {
  db: SQLite.SQLiteDatabase;
  store: AssistantStore;
  /** The name or words said along with the skill, or '' */
  about: string;
}

/**
 * A whole job from one message. It only reads records: every change it offers is a button
 * that asks the owner to confirm first.
 */
export interface Skill {
  label: string;
  /** What it does, shown under the label in the "/" menu */
  detail: string;
  /** What is sent when it is picked */
  question: string;
  /** For a skill about one person: a full message, as `question` is then only its start */
  example?: string;
  /** The assistants that have it are the ones that know one of these */
  areas: Area[];
  /** 'plan' puts it under "Plan and analyse" in the menu. Others are everyday jobs. */
  group?: 'plan';
  /** The store feature it needs */
  module?: keyof AppFeatureFlags;
  /** Ways to ask for it. The first group that matched is given to `run` as `about`. */
  says: RegExp[];
  run: (input: SkillInput) => Promise<AssistantAnswer>;
}
