import React from 'react';
import { confirmRestore } from '../lib/confirmRestore';
import { useMutation } from '../stores/useMutation';
import { useStyles } from '../styles/useStyles';
import { Button } from './ui/Button';
import { MoreOptions } from './ui/MoreOptions';

/** "Restore a backup" for when nobody is logged in: on a new phone, or when the data could not be read */
export const RestoreOptions: React.FC<{ disabled?: boolean; onRestored: () => Promise<void> }> = ({
  disabled = false,
  onRestored,
}) => {
  const { s } = useStyles();
  const { busy, submit } = useMutation();
  const restore = (source: 'drive' | 'file') => confirmRestore(source, submit, onRestored);
  return (
    <MoreOptions title="Restore a backup">
      <Button
        title={busy ? 'Please wait...' : 'Restore From Google Drive'}
        variant="outline"
        disabled={busy || disabled}
        onPress={() => restore('drive')}
        style={s.mb10}
      />
      <Button title="Restore From File" variant="outline" disabled={busy || disabled} onPress={() => restore('file')} />
    </MoreOptions>
  );
};
