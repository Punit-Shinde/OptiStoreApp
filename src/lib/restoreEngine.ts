import type * as SQLite from 'expo-sqlite';
import { runDataFixes } from './dataFixes';

// Parents before children
export const TABLES = [
  'app_config',
  'items',
  'bill_of_materials',
  'contacts',
  'invoice_sequences',
  'transactions',
  'transaction_items',
  'ledger_entries',
  'cash_shifts',
  'audit_events',
  'sync_outbox',
  'staff',
  'staff_attendance',
  'assistant_chats',
];

// These belong to this phone, not to the backup
export const KEEP_CONFIG = [
  'local_account',
  'recovery_code_unsaved',
  'login_tries',
  'auth_session',
  'last_backup_timestamp',
  'legacy_migrated',
  'terms_accepted',
  'setup_pending',
  'test_tools',
  'phone_alerts',
  'phone_alerts_asked',
  'phone_alerts_sent',
];

export const notABackup = 'This file is not a valid OptiStore backup.';

/**
 * Replaces all store data with the contents of a backup file.
 * Everything happens in one transaction, so a bad file leaves the current data as it was.
 */
export async function restoreFromDatabaseFile(db: SQLite.SQLiteDatabase, fileUri: string): Promise<void> {
  const path = decodeURIComponent(fileUri.replace(/^file:\/\//, '')).replace(/'/g, "''");

  try {
    await db.execAsync(`ATTACH DATABASE '${path}' AS backup;`);
  } catch {
    throw new Error(notABackup);
  }
  try {
    let found: string[];
    try {
      const rows = await db.getAllAsync<{ name: string }>("SELECT name FROM backup.sqlite_master WHERE type = 'table'");
      found = rows.map((r) => r.name);
      const check = await db.getFirstAsync<Record<string, string>>('PRAGMA backup.quick_check(1)');
      if (!check || Object.values(check)[0] !== 'ok') throw new Error(notABackup);
    } catch {
      throw new Error(notABackup);
    }
    if (!['app_config', 'items', 'contacts', 'transactions'].every((t) => found.includes(t))) {
      throw new Error(notABackup);
    }

    const marks = KEEP_CONFIG.map(() => '?').join(', ');
    const kept = await db.getAllAsync<{ key: string; value: string }>(
      `SELECT key, value FROM main.app_config WHERE key IN (${marks})`,
      KEEP_CONFIG,
    );

    // Has no effect inside a transaction, so it must be switched off first
    await db.execAsync('PRAGMA foreign_keys = OFF;');
    await db.withTransactionAsync(async () => {
      for (const table of TABLES) {
        await db.execAsync(`DELETE FROM main.${table};`);
        if (!found.includes(table)) continue;
        // Older backups can lack newer columns
        const current = await db.getAllAsync<{ name: string }>(`PRAGMA main.table_info(${table})`);
        const saved = (await db.getAllAsync<{ name: string }>(`PRAGMA backup.table_info(${table})`)).map((c) => c.name);
        const columns = current
          .map((c) => c.name)
          .filter((c) => saved.includes(c))
          .join(', ');
        await db.execAsync(`INSERT INTO main.${table} (${columns}) SELECT ${columns} FROM backup.${table};`);
      }
      await db.runAsync(`DELETE FROM main.app_config WHERE key IN (${marks})`, KEEP_CONFIG);
      for (const row of kept) {
        await db.runAsync('INSERT INTO main.app_config (key, value) VALUES (?, ?)', [row.key, row.value]);
      }
    });
  } finally {
    await db.execAsync('PRAGMA foreign_keys = ON;');
    await db.execAsync('DETACH DATABASE backup;');
  }

  await runDataFixes(db);
}
