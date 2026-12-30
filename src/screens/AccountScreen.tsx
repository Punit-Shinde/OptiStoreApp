import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { TextInput as PaperTextInput } from 'react-native-paper';
import { Text } from '../components/ui/Text';
import { Input } from '../components/ui/Input';
import { useFieldErrors } from '../lib/useFieldErrors';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { getLocalAccount, MIN_PASSWORD_LENGTH } from '../lib/localAccount';
import { showRecoveryCode } from '../lib/recoveryCodeAlert';
import { Button } from '../components/ui/Button';
import { accountStyles as styles } from '../styles/screens';
import { useStyles } from '../styles/useStyles';

export const AccountScreen: React.FC<{ section: 'profile' | 'security' }> = ({ section }) =>
  section === 'profile' ? <ProfileForm /> : <PasswordForm />;

const ProfileForm: React.FC = () => {
  const { businessProfile, updateBusinessProfile, userSession, updateUserDetails } = useAppStore();
  const { s } = useStyles();
  const [name, setName] = useState(userSession?.name || '');
  const [role, setRole] = useState(userSession?.role || '');
  const [phone, setPhone] = useState(businessProfile.phone || '');
  const [bio, setBio] = useState(businessProfile.tagline || '');
  const { fail, field } = useFieldErrors();

  const handleSave = async () => {
    if (!name.trim()) {
      return fail('name', 'Enter your name.');
    }
    try {
      await updateUserDetails({ name: name.trim(), role: role.trim() });
      await updateBusinessProfile({ phone: phone.trim(), tagline: bio.trim() });
      Alert.alert('Profile Saved', 'Your details are updated. The store name is changed in Store Settings.');
    } catch (err: any) {
      Alert.alert('Save Failed', err?.message || 'Could not save profile changes.');
    }
  };

  return (
    <View>
      <Input label="Full Name *" value={name} {...field('name', setName)} />
      <Input label="Email Address" helperText="Your login email cannot be changed" value={userSession?.email || ''} editable={false} />
      <Input label="Store Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Input label="Designation" value={role} onChangeText={setRole} />
      <Input label="Store Tagline / Notes" value={bio} onChangeText={setBio} multiline style={styles.bioInput} />
      <Button title="Save Profile Details" onPress={handleSave} style={s.mt12} />
    </View>
  );
};

const PasswordForm: React.FC = () => {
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
      .catch((err) => console.warn('[AccountScreen] Could not read account:', err));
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
    <View>
      <Text style={[styles.note, s.textMuted]}>
        {hasPassword
          ? 'Your password is saved only on this phone. Changing it also gives you a new recovery code.'
          : 'Set a password before logging out so you can sign back in to this store.'}
      </Text>
      {hasPassword && <Input label="Current Password *" value={current} onChangeText={setCurrent} {...secure} />}
      <Input label="New Password *" helperText={`At least ${MIN_PASSWORD_LENGTH} characters`} value={next} onChangeText={setNext} {...secure} />
      <Input label="Confirm New Password *" value={confirm} {...field('confirm', setConfirm)} {...secure} />
      <Button
        title={hasPassword ? 'Update Password' : 'Set Password'}
        onPress={handleSave}
        style={s.mt8}
      />
    </View>
  );
};
