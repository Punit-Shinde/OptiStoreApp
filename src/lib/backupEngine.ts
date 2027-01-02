import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as SQLite from 'expo-sqlite';
import { File } from 'expo-file-system';
import { KEEP_CONFIG, notABackup, restoreFromDatabaseFile } from './restoreEngine';
import { localDateString } from './utils';
// Safe dynamic loader for GoogleSignin native module
let GoogleSignin: any = null;
try {
  const gPkg = require('@react-native-google-signin/google-signin');
  GoogleSignin = gPkg.GoogleSignin;
} catch {
  console.log('[BackupEngine] GoogleSignin native module unavailable (Running in Expo Go).');
}

export interface BackupStatus {
  lastBackupTimestamp: number | null;
  isOverdue: boolean;
}

/**
 * Checks if native Google Sign-in is available in current runtime
 */
export function isGoogleSignInAvailable(): boolean {
  return !!GoogleSignin && typeof GoogleSignin.configure === 'function';
}

/**
 * Configure Google Sign-In with hidden appDataFolder permissions
 */
export function configureGoogleSignIn(): void {
  if (!isGoogleSignInAvailable()) return;
  try {
    GoogleSignin.configure({
      scopes: ['https://www.googleapis.com/auth/drive.appdata'],
    });
  } catch (err) {
    console.warn('[BackupEngine] GoogleSignin configure error:', err);
  }
}

/**
 * Safely fetches logged in Google email if available
 */
export async function getGoogleConnectedEmail(): Promise<string | null> {
  if (!isGoogleSignInAvailable()) return null;
  try {
    const currentUser = await GoogleSignin.getCurrentUser();
    return currentUser?.user?.email || null;
  } catch {
    return null;
  }
}

/**
 * Creates an uncorrupted, standalone SQLite snapshot by flushing WAL mode
 * using SQLite's native VACUUM INTO command.
 */
export async function createLocalSnapshot(db: SQLite.SQLiteDatabase): Promise<string> {
  const cacheDir = FileSystem.cacheDirectory;
  if (!cacheDir) {
    throw new Error("The app could not use this phone's storage.");
  }

  const snapshotFilename = 'backup_snapshot.db';
  const snapshotUri = `${cacheDir}${snapshotFilename}`;

  // 1. Delete previous snapshot if present
  try {
    await FileSystem.deleteAsync(snapshotUri, { idempotent: true });
  } catch {}

  // 2. Strip file:// prefix for SQLite engine if on Android/iOS/Unix
  let cleanDbPath = snapshotUri;
  if (cleanDbPath.startsWith('file://')) {
    cleanDbPath = cleanDbPath.slice(7);
  }

  // 3. Execute VACUUM INTO to flush WAL pages into a pristine single-file database
  const path = cleanDbPath.replace(/'/g, "''");
  await db.execAsync(`VACUUM INTO '${path}';`);

  // 4. The password and login belong to this phone, and the file can be shared with anyone.
  // secure_delete overwrites them, as a deleted row can otherwise still be read from the file.
  await db.execAsync(`ATTACH DATABASE '${path}' AS snapshot;`);
  try {
    await db.execAsync('PRAGMA snapshot.secure_delete = ON;');
    await db.runAsync(
      `DELETE FROM snapshot.app_config WHERE key IN (${KEEP_CONFIG.map(() => '?').join(', ')})`,
      KEEP_CONFIG,
    );
  } catch (err) {
    await FileSystem.deleteAsync(snapshotUri, { idempotent: true }).catch(() => {});
    throw err;
  } finally {
    await db.execAsync('DETACH DATABASE snapshot;');
  }

  return snapshotUri;
}

async function getDriveAccessToken(): Promise<string> {
  let accessToken: string | undefined;
  try {
    await GoogleSignin.hasPlayServices();
    if (!(await GoogleSignin.getCurrentUser())) {
      const result = await GoogleSignin.signIn();
      if (result?.type === 'cancelled') throw new Error('Google sign in was cancelled.');
    }
    ({ accessToken } = await GoogleSignin.getTokens());
  } catch (err: any) {
    // Google does not know this build: its package name and signing key are not in the Google Cloud project
    if (String(err?.code) === '10' || String(err?.message).includes('DEVELOPER_ERROR')) {
      console.warn('[BackupEngine] Google sign in is not set up for this build:', err);
      throw new Error(
        'Google Drive is not set up for this version of the app yet. For now, use Account > Backup > Use a backup file > Share Backup File.',
      );
    }
    throw err;
  }
  if (!accessToken) {
    throw new Error('Could not connect to Google Drive. Please try signing in again.');
  }
  return accessToken;
}

/**
 * Uploads an atomic database snapshot to Google Drive appDataFolder
 * under a 7-day rolling retention schedule (e.g. OptiStore_Backup_Mon.db).
 */
export async function executeSafeCloudBackup(
  db: SQLite.SQLiteDatabase,
): Promise<{ fileName: string; sizeBytes: number }> {
  if (!isGoogleSignInAvailable()) {
    throw new Error(
      'Google Drive backup is not available in this version of the app. Use "Share Backup File" on the Backup page instead.',
    );
  }

  configureGoogleSignIn();

  // 1. Create local WAL-safe snapshot
  const snapshotUri = await createLocalSnapshot(db);

  try {
    // 2. Obtain Google Drive OAuth2 Access Token
    const accessToken = await getDriveAccessToken();

    // 3. Formulate 7-Day Rolling Retention Name
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayOfWeek = days[new Date().getDay()];
    const fileName = `OptiStore_Backup_${dayOfWeek}.db`;

    // 4. Query Drive's appDataFolder to check if file already exists
    const searchUrl = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name='${fileName}'%20and%20trashed=false&fields=files(id,name)`;
    const searchRes = await fetch(searchUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!searchRes.ok) {
      throw new Error('Could not read your Google Drive backups. Please try again.');
    }
    const existingFile = (await searchRes.json()).files?.[0];

    // 5. Ask for a place to upload to. Google adds or changes the file only when all of it has arrived,
    // so a broken upload leaves the older backup as it was.
    const upload = 'https://www.googleapis.com/upload/drive/v3/files';
    const startRes = await fetch(
      `${upload}${existingFile ? `/${existingFile.id}` : ''}?uploadType=resumable&fields=id,size`,
      {
        method: existingFile ? 'PATCH' : 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Upload-Content-Type': 'application/x-sqlite3',
        },
        body: JSON.stringify(existingFile ? {} : { name: fileName, parents: ['appDataFolder'] }),
      },
    );
    const uploadUrl = startRes.headers.get('location');
    if (!startRes.ok || !uploadUrl) {
      throw new Error('Google Drive did not accept the backup. Please try again.');
    }
    const uploadResult = await FileSystem.uploadAsync(uploadUrl, snapshotUri, {
      httpMethod: 'PUT',
      headers: { 'Content-Type': 'application/x-sqlite3' },
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    });
    if (uploadResult.status < 200 || uploadResult.status >= 300) {
      throw new Error(`Google Drive did not take the backup (${uploadResult.status}). Please try again.`);
    }

    const fileInfo = await FileSystem.getInfoAsync(snapshotUri);
    const sizeBytes = (fileInfo.exists && fileInfo.size) || 0;
    if (Number(JSON.parse(uploadResult.body).size) !== sizeBytes) {
      throw new Error('Google Drive did not get the whole backup. Please try again.');
    }

    // 6. Record last backup timestamp in SQLite app_config
    const now = Date.now();
    await db.runAsync("INSERT OR REPLACE INTO app_config (key, value) VALUES ('last_backup_timestamp', ?)", [
      String(now),
    ]);

    return { fileName, sizeBytes };
  } finally {
    // 7. Always cleanup temporary snapshot file
    try {
      await FileSystem.deleteAsync(snapshotUri, { idempotent: true });
    } catch {}
  }
}

/**
 * Exports and shares a clean standalone .db file via native Android/iOS share sheet
 */
export async function exportDatabaseFile(db: SQLite.SQLiteDatabase): Promise<void> {
  const snapshotUri = await createLocalSnapshot(db);
  const docDir = FileSystem.documentDirectory;
  if (!docDir) {
    throw new Error("The app could not use this phone's storage.");
  }

  const exportFilename = `OptiStore_Export_${localDateString()}.db`;
  const exportPath = `${docDir}${exportFilename}`;

  try {
    // Copy snapshot to document directory
    await FileSystem.copyAsync({
      from: snapshotUri,
      to: exportPath,
    });

    const isAvailable = await Sharing.isAvailableAsync();
    if (!isAvailable) {
      throw new Error('This phone cannot share files.');
    }

    await Sharing.shareAsync(exportPath, {
      mimeType: 'application/x-sqlite3',
      dialogTitle: 'Share Backup File',
      UTI: 'public.database',
    });
  } finally {
    // Clean up temporary files
    try {
      await FileSystem.deleteAsync(snapshotUri, { idempotent: true });
      await FileSystem.deleteAsync(exportPath, { idempotent: true });
    } catch {}
  }
}

/** Replaces the store data with the newest Google Drive backup that can be read. */
export async function restoreLatestCloudBackup(
  db: SQLite.SQLiteDatabase,
): Promise<{ madeAt: Date; skippedNewer: boolean }> {
  if (!isGoogleSignInAvailable()) {
    throw new Error(
      'Google Drive is not available in this version of the app. Use "Restore from Backup File" instead.',
    );
  }
  configureGoogleSignIn();
  const headers = { Authorization: `Bearer ${await getDriveAccessToken()}` };

  const listRes = await fetch(
    'https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&orderBy=modifiedTime%20desc&pageSize=20&fields=files(id,modifiedTime,size)',
    { headers },
  );
  if (!listRes.ok) {
    throw new Error('Could not read your Google Drive backups. Please try again.');
  }
  const backups: { id: string; modifiedTime: string; size?: string }[] = (await listRes.json()).files ?? [];
  if (!backups.length) {
    throw new Error('No backup was found in this Google account.');
  }

  const target = `${FileSystem.cacheDirectory}restore_candidate.db`;
  try {
    for (const backup of backups) {
      // Older versions of the app could leave an empty file when an upload broke
      if (!Number(backup.size)) continue;
      const download = await FileSystem.downloadAsync(
        `https://www.googleapis.com/drive/v3/files/${backup.id}?alt=media`,
        target,
        { headers },
      );
      // A bad network is no reason to go back to an older backup
      if (download.status !== 200) {
        throw new Error('The backup could not be downloaded. Please try again.');
      }
      try {
        await restoreFromDatabaseFile(db, target);
        return { madeAt: new Date(backup.modifiedTime), skippedNewer: backup !== backups[0] };
      } catch (err: any) {
        if (err?.message !== notABackup) throw err;
        console.warn('[BackupEngine] Skipped a damaged backup from', backup.modifiedTime);
      }
    }
  } finally {
    await FileSystem.deleteAsync(target, { idempotent: true }).catch(() => {});
  }
  throw new Error('None of the backups in this Google account can be opened.');
}

/**
 * Lets the user pick an exported backup file and restores it. Returns false if they cancelled.
 */
export async function restoreFromPickedFile(db: SQLite.SQLiteDatabase): Promise<boolean> {
  if (!FileSystem.cacheDirectory) {
    throw new Error('Restoring a backup file only works in the phone app.');
  }
  const picked = await File.pickFileAsync();
  if (picked.canceled) return false;
  const source = picked.result;

  const target = `${FileSystem.cacheDirectory}restore_candidate.db`;
  try {
    await FileSystem.copyAsync({ from: source.uri, to: target });
    await restoreFromDatabaseFile(db, target);
  } finally {
    await FileSystem.deleteAsync(target, { idempotent: true }).catch(() => {});
  }
  return true;
}
