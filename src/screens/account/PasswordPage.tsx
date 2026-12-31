import React, { useEffect, useState } from 'react';
import { TextInput as PaperTextInput } from 'react-native-paper';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Text } from '../../components/ui/Text';
import { customAlert as Alert } from '../../lib/customAlert';
import { getLocalAccount, MIN_PASSWORD_LENGTH } from '../../lib/localAccount';
import { showRecoveryCode } from '../../lib/recoveryCodeAlert';
import { useAppStore } from '../../lib/store';
import { useFieldErrors } from '../../lib/useFieldErrors';
import { useStyles } from '../../styles/useStyles';

export const PasswordPage: React.FC = () => {
  const { changePassword } = useAppStore();
  const { s, colors } = useStyles();
  const [hasPassword, setHasPassword] = useState(true);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { fail, field } = useFieldErrors();

  useEffect(() => {
    getLocalAccount()
      .then((account) => setHasPassword(!!account))
      .catch((err) => console.warn('[PasswordPage] Could not read account:', err));
  }, []);

  const handleSave = async () => {
    if (next !== confirm) {
      return fail('confirm', 'This does not match the new password.');
    }
    try {
      const code = await changePassword(current, next);
      setHasPassword(true);
      setCurrent('');
      setNext('');
      setConfirm('');
      showRecoveryCode(code);
    } catch (err: any) {
      Alert.alert('Password Not Changed', err?.message || 'Please try again.');
    }
  };

  const secure = {
    secureTextEntry: !showPassword,
    autoCapitalize: 'none',
    autoCorrect: false,
    right: (
      <PaperTextInput.Icon
        icon={showPassword ? 'lucide:eye-off' : 'lucide:eye'}
        color={colors.textSecondary}
        onPress={() => setShowPassword((v) => !v)}
        accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
      />
    ),
  } as const;
  return (
    <Card>
      <Text style={s.pageNote}>
        {hasPassword
          ? 'Your password is saved only on this phone. Changing it also gives you a new recovery code.'
          : 'Set a password before logging out so you can sign back in to this store.'}
      </Text>
      {hasPassword && <Input label="Current Password *" value={current} onChangeText={setCurrent} {...secure} />}
      <Input
        label="New Password *"
        helperText={`At least ${MIN_PASSWORD_LENGTH} characters`}
        value={next}
        onChangeText={setNext}
        {...secure}
      />
      <Input label="Confirm New Password *" value={confirm} {...field('confirm', setConfirm)} {...secure} />
      <Button title={hasPassword ? 'Update Password' : 'Set Password'} onPress={handleSave} style={s.mt8} />
    </Card>
  );
};
