import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Crypto from 'expo-crypto';
import * as SQLite from 'expo-sqlite';

export type MediaType = 'PRODUCT' | 'RECEIPT';

/**
 * Returns the absolute filesystem URI from a stored relative media path
 */
export function getAbsoluteMediaPath(relativePath: string): string {
  if (!relativePath) return '';
  if (relativePath.startsWith('file://') || relativePath.startsWith('content://') || relativePath.startsWith('http')) {
    return relativePath;
  }
  const baseDir = FileSystem.documentDirectory || '';
  return `${baseDir}${relativePath.startsWith('/') ? relativePath.slice(1) : relativePath}`;
}

/**
 * Downscales and re-encodes raw captured images to optimized WebP format
 * and stores them in the sandboxed app documents directory.
 * Returns relative path only (e.g. "media/receipts/{uuid}.webp") for database storage.
 */
export async function compressAndStoreMedia(
  sourceUri: string,
  type: MediaType
): Promise<string> {
  const subfolder = type === 'PRODUCT' ? 'products' : 'receipts';
  const baseDir = FileSystem.documentDirectory;
  if (!baseDir) {
    throw new Error('FileSystem.documentDirectory is not accessible.');
  }

  const targetDir = `${baseDir}media/${subfolder}/`;
  await FileSystem.makeDirectoryAsync(targetDir, { intermediates: true });

  const fileId = Crypto.randomUUID();
  const filename = `${fileId}.webp`;
  const destinationUri = `${targetDir}${filename}`;

  // Image manipulation parameters according to Phase 5 specification
  const actions: ImageManipulator.Action[] = [];
  let quality = 0.75;

  if (type === 'PRODUCT') {
    actions.push({ resize: { width: 512, height: 512 } });
    quality = 0.75;
  } else {
    actions.push({ resize: { width: 1200 } });
    quality = 0.65;
  }

  const result = await ImageManipulator.manipulateAsync(
    sourceUri,
    actions,
    {
      compress: quality,
      format: ImageManipulator.SaveFormat.WEBP,
    }
  );

  // Move or copy manipulated WebP to sandboxed destination
  await FileSystem.copyAsync({
    from: result.uri,
    to: destinationUri,
  });

  // Clean up temporary cache file
  try {
    await FileSystem.deleteAsync(result.uri, { idempotent: true });
  } catch {}

  return `media/${subfolder}/${filename}`;
}

/**
 * Scans sandboxed media directories and purges physical files lacking active SQLite references
 */
export async function purgeOrphanMediaFiles(
  db: SQLite.SQLiteDatabase
): Promise<{ purgedCount: number }> {
  let purgedCount = 0;
  const baseDir = FileSystem.documentDirectory;
  if (!baseDir) return { purgedCount: 0 };

  try {
    // 1. Gather all active non-deleted database image paths
    const itemRows = await db.getAllAsync<{ path: string | null }>(
      'SELECT image_path AS path FROM items WHERE image_path IS NOT NULL AND is_deleted = 0'
    );
    const ledgerRows = await db.getAllAsync<{ path: string | null }>(
      'SELECT receipt_image_path AS path FROM ledger_entries WHERE receipt_image_path IS NOT NULL AND is_deleted = 0'
    );
    const txRows = await db.getAllAsync<{ path: string | null }>(
      'SELECT receipt_image_path AS path FROM transactions WHERE receipt_image_path IS NOT NULL AND is_deleted = 0'
    );

    const activePaths = new Set<string>();
    [...itemRows, ...ledgerRows, ...txRows].forEach((r) => {
      if (r.path && !r.path.startsWith('meta:')) {
        activePaths.add(r.path.trim());
      } else if (r.path) {
        // Product photos are stored inside the packed product details
        const { imageUrl } = JSON.parse(r.path.slice('meta:'.length));
        const relative = imageUrl?.match(/media\/(?:products|receipts)\/[^/]+$/)?.[0];
        if (relative) activePaths.add(relative);
      }
    });

    // 2. Scan both subdirectories: media/products and media/receipts
    const subfolders = ['products', 'receipts'];
    for (const folder of subfolders) {
      const folderUri = `${baseDir}media/${folder}/`;
      const dirInfo = await FileSystem.getInfoAsync(folderUri);
      if (!dirInfo.exists) continue;

      const fileNames = await FileSystem.readDirectoryAsync(folderUri);
      for (const name of fileNames) {
        const relative = `media/${folder}/${name}`;
        if (!activePaths.has(relative)) {
          // Orphan file detected; delete physically
          const fileUri = `${folderUri}${name}`;
          await FileSystem.deleteAsync(fileUri, { idempotent: true });
          purgedCount++;
        }
      }
    }
  } catch (err) {
    console.error('[MediaEngine] Orphan purge error:', err);
  }

  return { purgedCount };
}
