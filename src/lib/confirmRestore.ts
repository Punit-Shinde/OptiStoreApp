import { restoreFromPickedFile, restoreLatestCloudBackup } from './backupEngine';
import { customAlert as Alert } from './customAlert';
import { getDatabase } from './db';

/** Asks first, then puts a backup in place of all data. `submit` comes from useMutation. */
export function confirmRestore(
  source: 'drive' | 'file',
  submit: (work: () => Promise<void>, onError: (err: any) => void) => void,
  onRestored: () => Promise<void>,
) {
  const restore = async () => {
    const db = await getDatabase();
    let text = 'Your store data is back.';
    if (source === 'drive') {
      const { madeAt, skippedNewer } = await restoreLatestCloudBackup(db);
      text = `Your store data from ${madeAt.toLocaleString('en-IN')} is back.`;
      if (skippedNewer) text += '\nA newer backup was damaged, so this older one was used.';
    } else if (!(await restoreFromPickedFile(db))) return;
    await onRestored();
    Alert.alert('Backup Restored', text);
  };
  Alert.alert(
    'Restore Backup?',
    'This replaces everything in the app with the backup. Photos are not part of backups.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Restore',
        style: 'destructive',
        onPress: () =>
          submit(restore, (err) =>
            Alert.alert('Backup Not Restored', err?.message || 'Your current data was not changed.'),
          ),
      },
    ],
  );
}
