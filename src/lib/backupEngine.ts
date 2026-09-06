import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as SQLite from 'expo-sqlite';
// Safe dynamic loader for GoogleSignin native module
let GoogleSignin: any = null;
try {
  const gPkg = require('@react-native-google-signin/google-signin');
  GoogleSignin = gPkg.GoogleSignin;
} catch (err) {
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

/**
 * Uploads an atomic database snapshot to Google Drive appDataFolder
 * under a 7-day rolling retention schedule (e.g. OptiStore_Backup_Mon.db).
 */
export async function executeSafeCloudBackup(
  db: SQLite.SQLiteDatabase
): Promise<{ fileName: string; sizeBytes: number }> {
  if (!isGoogleSignInAvailable()) {
    throw new Error('Google Drive cloud backup requires a standalone APK build (eas:build). In Expo Go, please use the "Export / Share .db File" button below to export your complete database.');
  }

  configureGoogleSignIn();

  // 1. Create local WAL-safe snapshot
  const snapshotUri = await createLocalSnapshot(db);

  try {
    // 2. Obtain Google Drive OAuth2 Access Token
    await GoogleSignin.hasPlayServices();
    let currentUser = await GoogleSignin.getCurrentUser();
    if (!currentUser) {
      await GoogleSignin.signIn();
    }

    const tokens = await GoogleSignin.getTokens();
    const accessToken = tokens.accessToken;
    if (!accessToken) {
      throw new Error('Failed to retrieve valid Google Drive OAuth2 token.');
    }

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
    await db.runAsync(
      "INSERT OR REPLACE INTO app_config (key, value) VALUES ('last_backup_timestamp', ?)",
      [String(now)]
    );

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

  const exportFilename = `OptiStore_Export_${new Date().toISOString().slice(0, 10)}.db`;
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
