import React from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { confirmRestore } from '../lib/confirmRestore';
import { useMutation } from '../stores/useMutation';
import { useStyles } from '../styles/useStyles';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { EmptyState } from './ui/EmptyState';
import { MoreOptions } from './ui/MoreOptions';

/** Shown instead of the app when the saved data could not be read, so it never looks logged out and empty */
export const StartProblem: React.FC<{ onRetry: () => Promise<void> }> = ({ onRetry }) => {
  const { s } = useStyles();
  const { busy, submit } = useMutation();
  const restore = (source: 'drive' | 'file') => confirmRestore(source, submit, onRetry);
  return (
    <SafeAreaView style={[s.fill, s.fillCanvas]}>
      <ScrollView contentContainerStyle={s.screenContent}>
        <Card>
          <EmptyState
            icon="lucide:alert-triangle"
            title="Could not open your store data"
            description="Nothing was deleted. Please try again first. If this keeps happening, restore your last backup."
            actionLabel={busy ? 'Please wait...' : 'Try Again'}
            onAction={() => submit(onRetry)}
          />
        </Card>
        <Card>
          <MoreOptions title="Restore a backup">
            <Button
              title="Restore From Google Drive"
              variant="outline"
              disabled={busy}
              onPress={() => restore('drive')}
              style={s.mb10}
            />
            <Button title="Restore From File" variant="outline" disabled={busy} onPress={() => restore('file')} />
          </MoreOptions>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
};
