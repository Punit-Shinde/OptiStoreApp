import React from 'react';
import { Modal, Share, View } from 'react-native';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { useStyles } from '../styles/useStyles';
import { Button } from './ui/Button';
import { IconifyIcon } from './ui/IconifyIcon';
import { Text } from './ui/Text';

/** The recovery code after sign up or a new password. It comes back each time the app opens, until it is saved. */
export const RecoveryCodeSheet: React.FC = () => {
  const { colors, isAuthenticated, recoveryCodeSaved, unsavedCode } = useAppStore(
    'colors',
    'isAuthenticated',
    'recoveryCodeSaved',
    'unsavedCode',
  );
  const { s } = useStyles();
  if (!unsavedCode || !isAuthenticated) return null;

  const share = () =>
    Share.share({ message: `OptiStore recovery code: ${unsavedCode}\nKeep it private.` }).catch(() =>
      Alert.alert('Code Not Shared', 'Write the code down, or hold it to copy it.'),
    );

  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => undefined}>
      <View style={s.dialogBackdrop}>
        <View style={[s.dialog, s.shadowDialog]} accessibilityViewIsModal>
          <View style={s.dialogIcon}>
            <IconifyIcon name="lucide:info" size={26} color={colors.primary} />
          </View>
          <Text style={s.dialogTitle}>Write Down This Code</Text>
          <Text style={s.dialogCode} selectable>
            {unsavedCode}
          </Text>
          <Text style={s.dialogMessage}>
            You need this recovery code if you forget your password. Without it, nobody can open your store again. Hold
            the code to copy it.
          </Text>
          <View style={s.dialogButtons}>
            <Button title="Share Code" variant="outline" style={s.fill} onPress={share} />
            <Button title="I Have Saved It" style={s.fill} onPress={recoveryCodeSaved} />
          </View>
        </View>
      </View>
    </Modal>
  );
};
