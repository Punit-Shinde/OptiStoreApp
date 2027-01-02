import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { PhotoField } from '../../components/PhotoField';
import { Avatar, AVATAR_ICONS } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Text } from '../../components/ui/Text';
import { customAlert as Alert } from '../../lib/customAlert';
import { useAppStore } from '../../lib/store';
import { useFieldErrors } from '../../lib/useFieldErrors';
import { useStyles } from '../../styles/useStyles';
import { useFields } from '../../stores/useFields';

export const ProfilePage: React.FC<{ onSaved: () => void }> = ({ onSaved }) => {
  const { userSession, updateUserDetails } = useAppStore('userSession', 'updateUserDetails');
  const { s } = useStyles();
  const [{ name, role, avatar }, { name: setName, role: setRole, avatar: setAvatar }] = useFields(() => ({
    name: userSession?.name || '',
    role: userSession?.role || '',
    avatar: userSession?.avatar || '',
  }));
  const { fail, field } = useFieldErrors();

  const save = async () => {
    if (!name.trim()) return fail('name', 'Enter your name.');
    try {
      await updateUserDetails({ name: name.trim(), role: role.trim(), avatar });
      Alert.alert('Profile Saved', 'Your details are updated.');
      onSaved();
    } catch (err: any) {
      Alert.alert('Profile Not Saved', err?.message || 'Please try again.');
    }
  };

  return (
    <>
      <Card>
        <PhotoField noun="Photo" value={avatar} name={name} onChange={setAvatar} />
        <Text style={s.menuDetail}>Or pick a picture</Text>
        <View style={s.avatarChoices}>
          {AVATAR_ICONS.map(({ id, label }) => (
            <TouchableOpacity
              key={id}
              style={[s.avatarChoice, avatar === id && s.avatarChoiceOn]}
              onPress={() => setAvatar(id)}
              accessibilityRole="button"
              accessibilityState={{ selected: avatar === id }}
            >
              <Avatar value={id} name="" size="small" />
              <Text style={s.menuDetail}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Card>
      <Card>
        <Input label="Full Name *" value={name} {...field('name', setName)} />
        <Input label="Role" value={role} onChangeText={setRole} />
        <Input
          label="Email Address"
          helperText="Your login email cannot be changed"
          value={userSession?.email || ''}
          editable={false}
        />
        <Button title="Save" onPress={save} />
      </Card>
    </>
  );
};
