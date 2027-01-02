import React from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation } from '../stores/useMutation';
import { useStyles } from '../styles/useStyles';
import { RestoreOptions } from './RestoreOptions';
import { Card } from './ui/Card';
import { EmptyState } from './ui/EmptyState';

/** Shown instead of the app when the saved data could not be read, so it never looks logged out and empty */
export const StartProblem: React.FC<{ onRetry: () => Promise<void> }> = ({ onRetry }) => {
  const { s } = useStyles();
  const { busy, submit } = useMutation();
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
          <RestoreOptions disabled={busy} onRestored={onRetry} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
};
