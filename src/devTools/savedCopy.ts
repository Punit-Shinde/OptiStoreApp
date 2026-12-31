import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import type * as SQLite from 'expo-sqlite';
import { KEEP_CONFIG, TABLES } from '../lib/restoreEngine';

/** One copy of all store data, to test something and then go back. */
interface SavedCopy {
  savedAt: number;
  tables: Record<string, Record<string, SQLite.SQLiteBindValue>[]>;
}

const KEY = 'test_saved_copy';
const FILE = `${FileSystem.documentDirectory ?? ''}test_saved_copy.json`;
const isWeb = Platform.OS === 'web';

async function readCopy(): Promise<SavedCopy | null> {
  let raw: string | null = null;
  if (isWeb) raw = await AsyncStorage.getItem(KEY);
  else if ((await FileSystem.getInfoAsync(FILE)).exists) raw = await FileSystem.readAsStringAsync(FILE);
  return raw ? JSON.parse(raw) : null;
}

export const getCopyTime = async (): Promise<number | null> => (await readCopy())?.savedAt ?? null;

export async function saveCopy(db: SQLite.SQLiteDatabase): Promise<void> {
  const copy: SavedCopy = { savedAt: Date.now(), tables: {} };
  for (const table of TABLES) copy.tables[table] = await db.getAllAsync(`SELECT * FROM ${table}`);
  copy.tables.app_config = copy.tables.app_config.filter((row) => !KEEP_CONFIG.includes(String(row.key)));
  const raw = JSON.stringify(copy);
  if (isWeb) await AsyncStorage.setItem(KEY, raw);
  else await FileSystem.writeAsStringAsync(FILE, raw);
}

const keepList = KEEP_CONFIG.map((key) => `'${key}'`).join(', ');

/** Empties every table, then runs `fill`. If anything fails, the data stays as it was. */
async function replaceAll(db: SQLite.SQLiteDatabase, keepConfig: string, fill: () => Promise<void>): Promise<void> {
  // Has no effect inside a transaction, so it must be switched off first
  await db.execAsync('PRAGMA foreign_keys = OFF;');
  try {
    await db.withTransactionAsync(async () => {
      for (const table of TABLES) {
        await db.execAsync(`DELETE FROM ${table}${table === 'app_config' ? ` WHERE key NOT IN (${keepConfig})` : ''};`);
      }
      await fill();
    });
  } finally {
    await db.execAsync('PRAGMA foreign_keys = ON;');
  }
}

export async function goBackToCopy(db: SQLite.SQLiteDatabase): Promise<void> {
  const copy = await readCopy();
  if (!copy) throw new Error('There is no saved copy yet.');
  await replaceAll(db, keepList, async () => {
    for (const table of TABLES) {
      for (const row of copy.tables[table] || []) {
        const columns = Object.keys(row);
        await db.runAsync(
          `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
          Object.values(row),
        );
      }
    }
  });
}

/** Removes everything, the account too. Old data from before SQLite must not come back, so that note stays. */
export const eraseEverything = (db: SQLite.SQLiteDatabase): Promise<void> =>
  replaceAll(db, "'legacy_migrated'", async () => {});

export async function countRecords(db: SQLite.SQLiteDatabase): Promise<{ label: string; count: number }[]> {
  const count = async (label: string, from: string) => ({
    label,
    count: (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${from}`))?.n ?? 0,
  });
  return [
    await count('Products', 'items WHERE is_deleted = 0'),
    await count('Customers', "contacts WHERE is_deleted = 0 AND type = 'CUSTOMER'"),
    await count('Suppliers', "contacts WHERE is_deleted = 0 AND type = 'SUPPLIER'"),
    await count('Bills', "transactions WHERE is_deleted = 0 AND transaction_type = 'SALE'"),
    await count('Khata and expense entries', 'ledger_entries WHERE is_deleted = 0'),
    await count('Staff', 'staff WHERE is_active = 1'),
    await count('Open shifts', "cash_shifts WHERE status = 'OPEN'"),
  ];
}
