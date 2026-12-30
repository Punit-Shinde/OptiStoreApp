import React, { useEffect, useState } from 'react';
import { View, StyleSheet, type TextInputProps } from 'react-native';
import { Text, TextInput } from '../components/ui/Text';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { getLocalAccount, MIN_PASSWORD_LENGTH } from '../lib/localAccount';
import { showRecoveryCode } from '../lib/recoveryCodeAlert';
import { Button } from '../components/ui/Button';

export const AccountScreen: React.FC<{ section: 'profile' | 'security' }> = ({ section }) =>
  section === 'profile' ? <ProfileForm /> : <PasswordForm />;

const Field: React.FC<TextInputProps & { label: string }> = ({ label, style, ...input }) => {
  const { colors } = useAppStore();
  return (
    <View style={styles.formGroup}>
      <Text style={[styles.formLabel, { color: colors.text }]}>{label}</Text>
      <TextInput
        style={[
          styles.formInput,
          {
            backgroundColor: colors.inputBg,
            borderColor: colors.inputBorder,
            color: input.editable === false ? colors.textTertiary : colors.text,
          },
          style,
        ]}
        placeholderTextColor={colors.textTertiary}
        {...input}
      />
    </View>
  );
};

const ProfileForm: React.FC = () => {
  const { businessProfile, updateBusinessProfile, userSession, updateUserDetails } = useAppStore();
  const [name, setName] = useState(userSession?.name || '');
  const [role, setRole] = useState(userSession?.role || '');
  const [phone, setPhone] = useState(businessProfile.phone || '');
  const [bio, setBio] = useState(businessProfile.tagline || '');

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Name Needed', 'Please enter your name.');
      return;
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
      <Field label="Full Name *" value={name} onChangeText={setName} />
      <Field label="Email Address (Read-only)" value={userSession?.email || ''} editable={false} />
      <Field label="Store Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label="Designation" value={role} onChangeText={setRole} />
      <Field label="Store Tagline / Notes" value={bio} onChangeText={setBio} multiline style={styles.bioInput} />
      <Button title="Save Profile Details" onPress={handleSave} style={{ marginTop: 12 }} />
    </View>
  );
};

const PasswordForm: React.FC = () => {
  const { colors, changePassword } = useAppStore();
  const [hasPassword, setHasPassword] = useState(true);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    getLocalAccount()
      .then((account) => setHasPassword(!!account))
      .catch((err) => console.warn('[AccountScreen] Could not read account:', err));
  }, []);

  const handleSave = async () => {
    if (next !== confirm) {
      Alert.alert('Passwords Do Not Match', 'Please type the new password the same way twice.');
      return;
    }
    setIsSaving(true);
    try {
      const code = await changePassword(current, next);
      setHasPassword(true);
      setCurrent('');
      setNext('');
      setConfirm('');
      showRecoveryCode(code);
    } catch (err: any) {
      Alert.alert('Password Not Changed', err?.message || 'Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const secure = { secureTextEntry: true, autoCapitalize: 'none', autoCorrect: false } as const;
  return (
    <View>
      <Text style={[styles.note, { color: colors.textSecondary }]}>
        {hasPassword
          ? 'Your password is saved only on this phone. Changing it also gives you a new recovery code.'
          : 'This account has no password yet. Set one before you log out, or you will need to sign up again.'}
      </Text>
      {hasPassword && <Field label="Current Password *" value={current} onChangeText={setCurrent} {...secure} />}
      <Field label={`New Password * (at least ${MIN_PASSWORD_LENGTH} characters)`} value={next} onChangeText={setNext} {...secure} />
      <Field label="Confirm New Password *" value={confirm} onChangeText={setConfirm} {...secure} />
      <Button
        title={isSaving ? 'Saving...' : hasPassword ? 'Update Password' : 'Set Password'}
        disabled={isSaving}
        onPress={handleSave}
        style={{ marginTop: 8 }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  note: { fontSize: 12.5, lineHeight: 18, marginBottom: 14 },
  formGroup: { marginBottom: 12 },
  formLabel: { fontSize: 12, fontWeight: '700', marginBottom: 4 },
  formInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13 },
  bioInput: { minHeight: 72, textAlignVertical: 'top' },
});
