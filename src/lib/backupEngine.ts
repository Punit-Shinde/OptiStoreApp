import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as SQLite from 'expo-sqlite';
import { File } from 'expo-file-system';
import { restoreFromDatabaseFile } from './restoreEngine';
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
    throw new Error('FileSystem.cacheDirectory is unavailable.');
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
  await db.execAsync(`VACUUM INTO '${cleanDbPath}';`);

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
    const searchData = await searchRes.json();
    const existingFile = searchData.files && searchData.files.length > 0 ? searchData.files[0] : null;

    let targetFileId: string;

    if (existingFile) {
      targetFileId = existingFile.id;
    } else {
      // Create file metadata in appDataFolder
      const createMetaRes = await fetch('https://www.googleapis.com/drive/v3/files', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: fileName,
          parents: ['appDataFolder'],
        }),
      });
      const metaJson = await createMetaRes.json();
      if (!metaJson.id) {
        throw new Error('Google Drive did not accept the backup. Please try again.');
      }
      targetFileId = metaJson.id;
    }

    // 5. Upload binary contents to Google Drive via native streaming
    const uploadUrl = `https://www.googleapis.com/upload/drive/v3/files/${targetFileId}?uploadType=media`;
    const uploadResult = await FileSystem.uploadAsync(uploadUrl, snapshotUri, {
      httpMethod: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/x-sqlite3',
      },
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    });

    if (uploadResult.status < 200 || uploadResult.status >= 300) {
      throw new Error(`Google Drive upload failed with status ${uploadResult.status}: ${uploadResult.body}`);
    }

    // 6. Record last backup timestamp in SQLite app_config
    const now = Date.now();
    await db.runAsync("INSERT OR REPLACE INTO app_config (key, value) VALUES ('last_backup_timestamp', ?)", [
      String(now),
    ]);

    const fileInfo = await FileSystem.getInfoAsync(snapshotUri);
    const sizeBytes = (fileInfo.exists && fileInfo.size) || 0;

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
    throw new Error('FileSystem.documentDirectory is unavailable.');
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
      throw new Error('Native file sharing is not supported on this device.');
    }

    await Sharing.shareAsync(exportPath, {
      mimeType: 'application/x-sqlite3',
      dialogTitle: 'Export OptiStore Database',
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

/**
 * Replaces the store data with the newest Google Drive backup. Returns when that backup was made.
 */
export async function restoreLatestCloudBackup(db: SQLite.SQLiteDatabase): Promise<Date> {
  if (!isGoogleSignInAvailable()) {
    throw new Error(
      'Google Drive is not available in this version of the app. Use "Restore from Backup File" instead.',
    );
  }
  configureGoogleSignIn();
  const headers = { Authorization: `Bearer ${await getDriveAccessToken()}` };

  const listRes = await fetch(
    'https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&orderBy=modifiedTime%20desc&pageSize=1&fields=files(id,modifiedTime)',
    { headers },
  );
  if (!listRes.ok) {
    throw new Error('Could not read your Google Drive backups. Please try again.');
  }
  const latest = (await listRes.json()).files?.[0];
  if (!latest) {
    throw new Error('No backup was found in this Google account.');
  }

  const target = `${FileSystem.cacheDirectory}restore_candidate.db`;
  try {
    const download = await FileSystem.downloadAsync(
      `https://www.googleapis.com/drive/v3/files/${latest.id}?alt=media`,
      target,
      { headers },
    );
    if (download.status !== 200) {
      throw new Error('The backup could not be downloaded. Please try again.');
    }
    await restoreFromDatabaseFile(db, target);
  } finally {
    await FileSystem.deleteAsync(target, { idempotent: true }).catch(() => {});
  }
  return new Date(latest.modifiedTime);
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
