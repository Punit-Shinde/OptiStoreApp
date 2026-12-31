import * as SQLite from 'expo-sqlite';
import { BACKUP_EVERY_MS } from './storeAlerts';

export interface BackupHealthResult {
  isHealthy: boolean;
  lastBackupTime: number | null;
  hoursElapsed: number;
}

/**
 * Checks if a WAL-safe cloud backup has succeeded within the last 48 hours.
 */
export async function checkBackupHealth(db: SQLite.SQLiteDatabase): Promise<BackupHealthResult> {
  try {
    const row = await db.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_config WHERE key = 'last_backup_timestamp'",
    );

    if (!row || !row.value) {
      return { isHealthy: false, lastBackupTime: null, hoursElapsed: Infinity };
    }

    const lastBackupTime = parseInt(row.value, 10);
    if (isNaN(lastBackupTime)) {
      return { isHealthy: false, lastBackupTime: null, hoursElapsed: Infinity };
    }

    const elapsedMs = Date.now() - lastBackupTime;
    const hoursElapsed = Math.max(0, Math.floor(elapsedMs / (1000 * 60 * 60)));

    // Flag unhealthy if more than 48 hours have passed without a successful backup
    return {
      isHealthy: elapsedMs < BACKUP_EVERY_MS,
      lastBackupTime,
      hoursElapsed,
    };
  } catch (err) {
    console.warn('[Watchdog] Health check failed:', err);
    return { isHealthy: false, lastBackupTime: null, hoursElapsed: Infinity };
  }
}
