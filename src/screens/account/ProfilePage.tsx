import React, { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { customAlert as Alert } from '../../lib/customAlert';
import { useAppStore } from '../../lib/store';
import { useFieldErrors } from '../../lib/useFieldErrors';

export const ProfilePage: React.FC = () => {
  const { userSession, updateUserDetails } = useAppStore();
  const [name, setName] = useState(userSession?.name || '');
  const [role, setRole] = useState(userSession?.role || '');
  const { fail, field } = useFieldErrors();

  const save = async () => {
    if (!name.trim()) return fail('name', 'Enter your name.');
    try {
      await updateUserDetails({ name: name.trim(), role: role.trim() });
      Alert.alert('Profile Saved', 'Your details are updated.');
    } catch (err: any) {
      Alert.alert('Profile Not Saved', err?.message || 'Please try again.');
    }
  };

  return (
    <Card>
      <Input label="Full Name *" value={name} {...field('name', setName)} />
      <Input label="Role" value={role} onChangeText={setRole} />
      <Input label="Email Address" helperText="Your login email cannot be changed" value={userSession?.email || ''} editable={false} />
      <Button title="Save" onPress={save} />
    </Card>
  );
};
