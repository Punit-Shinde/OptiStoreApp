import React, { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { IconifyIcon } from '../../components/ui/IconifyIcon';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { MoreOptions } from '../../components/ui/MoreOptions';
import { Notice } from '../../components/ui/Notice';
import { Text } from '../../components/ui/Text';
import {
  configureGoogleSignIn,
  executeSafeCloudBackup,
  exportDatabaseFile,
  getGoogleConnectedEmail,
  restoreFromPickedFile,
  restoreLatestCloudBackup,
} from '../../lib/backupEngine';
import { BUSINESS_CONFIGS } from '../../lib/businessConfig';
import { customAlert as Alert } from '../../lib/customAlert';
import { getDatabase } from '../../lib/db';
import { useAppStore } from '../../lib/store';
import type { BackupHealthResult } from '../../lib/watchdog';
import { useStyles } from '../../styles/useStyles';

export function backupStatus({ hoursElapsed }: BackupHealthResult): string {
  if (hoursElapsed === Infinity) return 'No backup yet';
  if (hoursElapsed < 1) return 'Backed up just now';
  if (hoursElapsed < 48) return `Last backup ${hoursElapsed} ${hoursElapsed === 1 ? 'hour' : 'hours'} ago`;
  return `Last backup ${Math.floor(hoursElapsed / 24)} days ago`;
}

export const BackupPage: React.FC<{ health: BackupHealthResult; onChanged: () => void }> = ({ health, onChanged }) => {
  const { businessType, clearAllData, loadSampleDataForModel, reloadFromDatabase } = useAppStore();
  const { s, colors } = useStyles();
  const [googleEmail, setGoogleEmail] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [clearVisible, setClearVisible] = useState(false);
  const [typed, setTyped] = useState('');

  useEffect(() => {
    (async () => {
      configureGoogleSignIn();
      setGoogleEmail((await getGoogleConnectedEmail()) || '');
    })().catch((err) => console.warn('[BackupPage] Could not read the Google account:', err));
  }, []);

  /** Runs one job at a time and says so when it fails */
  const run = async (failTitle: string, failText: string, job: () => Promise<void>) => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      await job();
      onChanged();
    } catch (err: any) {
      console.warn(`[BackupPage] ${failTitle}:`, err);
      Alert.alert(failTitle, err?.message || failText);
    } finally {
      setIsBusy(false);
    }
  };

  const backUp = () =>
    run('Backup Not Done', 'Please try again.', async () => {
      const result = await executeSafeCloudBackup(await getDatabase());
      setGoogleEmail((await getGoogleConnectedEmail()) || '');
      Alert.alert('Backup Done', `${Math.round(result.sizeBytes / 1024)} KB saved to your Google Drive.`);
    });

  const share = () => run('Backup File Not Shared', 'Please try again.', async () => exportDatabaseFile(await getDatabase()));

  const confirmed = (title: string, message: string, action: string, job: () => void) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: action, style: 'destructive', onPress: job },
    ]);

  const restore = (source: 'drive' | 'file') =>
    confirmed(
      'Restore Backup?',
      'This replaces everything in the app with the backup. Photos are not part of backups.',
      'Restore',
      () =>
        run('Backup Not Restored', 'Your current data was not changed.', async () => {
          const db = await getDatabase();
          let when = '';
          if (source === 'drive') when = ` from ${(await restoreLatestCloudBackup(db)).toLocaleString('en-IN')}`;
          else if (!(await restoreFromPickedFile(db))) return;
          await reloadFromDatabase();
          Alert.alert('Backup Restored', `Your store data${when} is back.`);
        })
    );

  const loadSample = () =>
    confirmed(
      'Load Sample Data?',
      'This replaces your products, customers, suppliers, bills and Khata with sample data. It cannot be undone.',
      'Load Sample Data',
      () =>
        run('Sample Data Not Loaded', 'Nothing was changed.', async () => {
          await loadSampleDataForModel(businessType);
          Alert.alert('Sample Data Loaded', `Sample data for ${BUSINESS_CONFIGS[businessType].title} is ready.`);
        })
    );

  const closeClear = () => {
    setClearVisible(false);
    setTyped('');
  };
  const clearAll = () => {
    closeClear();
    return run('Data Not Deleted', 'Nothing was removed.', async () => {
      await clearAllData();
      Alert.alert('All Data Deleted', 'All store records on this phone have been removed.');
    });
  };

  return (
    <>
      <Notice text={backupStatus(health)} tone={health.isHealthy ? 'success' : 'warning'} />
      <Card style={s.gap10}>
        <Text style={s.fieldTitle}>Google Drive</Text>
        <Text style={s.pageNote}>
          {googleEmail ? `Connected as ${googleEmail}.` : 'You will be asked to sign in to Google.'} The last 7 days are kept.
        </Text>
        <Button
          title="Back Up Now"
          icon={<IconifyIcon name="lucide:cloud" size={16} color={colors.onPrimary} />}
          disabled={isBusy}
          onPress={backUp}
        />
        <Button title="Restore Last Backup" variant="outline" disabled={isBusy} onPress={() => restore('drive')} />
      </Card>
      <Card>
        <MoreOptions title="Use a backup file">
          <Button title="Share Backup File" variant="outline" disabled={isBusy} onPress={share} style={s.mb10} />
          <Button title="Restore From File" variant="outline" disabled={isBusy} onPress={() => restore('file')} style={s.mb10} />
        </MoreOptions>
        <MoreOptions title="Advanced">
          <Button title="Load Sample Data" variant="outline" disabled={isBusy} onPress={loadSample} style={s.mb10} />
          <Button title="Delete All Data" variant="outline" textStyle={s.textDanger} disabled={isBusy} onPress={() => setClearVisible(true)} />
        </MoreOptions>
      </Card>

      <Modal visible={clearVisible} title="Delete All Data?" onClose={closeClear}>
        <Text style={s.pageNote}>
          This removes every product, bill, customer, supplier, Khata entry and staff record from this phone. It cannot be undone, so make a backup first.
        </Text>
        <Input label="Type DELETE to confirm" value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} />
        <Button title="Delete All Data" variant="destructive" disabled={typed.trim().toUpperCase() !== 'DELETE'} onPress={clearAll} />
      </Modal>
    </>
  );
};
