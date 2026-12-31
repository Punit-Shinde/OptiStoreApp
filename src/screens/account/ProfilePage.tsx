import React, { useState } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { PhotoAdjuster } from '../../components/PhotoAdjuster';
import { Avatar, AVATAR_ICONS, isPhoto } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { IconifyIcon } from '../../components/ui/IconifyIcon';
import { Input } from '../../components/ui/Input';
import { Text } from '../../components/ui/Text';
import { customAlert as Alert } from '../../lib/customAlert';
import { capturePhotoFromCamera, pickImageFromGallery } from '../../lib/imagePickerHelper';
import { useAppStore } from '../../lib/store';
import { useFieldErrors } from '../../lib/useFieldErrors';
import { useStyles } from '../../styles/useStyles';

export const ProfilePage: React.FC<{ onSaved: () => void }> = ({ onSaved }) => {
  const { userSession, updateUserDetails } = useAppStore();
  const { s, colors } = useStyles();
  const [name, setName] = useState(userSession?.name || '');
  const [role, setRole] = useState(userSession?.role || '');
  const [avatar, setAvatar] = useState(userSession?.avatar || '');
  // The photo as picked, so Adjust can still show the parts that were cut off
  const [source, setSource] = useState('');
  const [adjusting, setAdjusting] = useState('');
  const { fail, field } = useFieldErrors();
  const hasPhoto = isPhoto(avatar);

  const upload = () => {
    const open = (pick: (crop: boolean) => Promise<string | null>) => async () => {
      const uri = await pick(false);
      if (uri) setAdjusting(uri);
    };
    Alert.alert('Profile Photo', 'Take a new photo or choose one.', [
      { text: 'Take Photo', onPress: open(capturePhotoFromCamera) },
      { text: 'Choose from Gallery', onPress: open(pickImageFromGallery) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };
  const adjust = () => setAdjusting(source || avatar);
  const choose = (value: string) => {
    setSource('');
    setAvatar(value);
  };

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
        <View style={s.photoRow}>
          <TouchableOpacity
            onPress={hasPhoto ? adjust : upload}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={hasPhoto ? 'Adjust photo' : 'Add a photo'}
          >
            <Avatar value={avatar} name={name || 'OS'} size="large" />
            <View style={s.photoBadge}>
              <IconifyIcon name={hasPhoto ? 'lucide:edit-3' : 'lucide:camera'} size={14} color={colors.onPrimary} />
            </View>
          </TouchableOpacity>
          <View style={s.photoButtons}>
            <Button title={hasPhoto ? 'Change Photo' : 'Upload Photo'} variant="outline" size="sm" onPress={upload} />
            {hasPhoto && <Button title="Adjust" variant="outline" size="sm" onPress={adjust} />}
            {!!avatar && (
              <Button title="Remove" variant="outline" size="sm" textStyle={s.textDanger} onPress={() => choose('')} />
            )}
          </View>
        </View>
        <Text style={s.menuDetail}>Or pick a picture</Text>
        <View style={s.avatarChoices}>
          {AVATAR_ICONS.map(({ id, label }) => (
            <TouchableOpacity
              key={id}
              style={[s.avatarChoice, avatar === id && s.avatarChoiceOn]}
              onPress={() => choose(id)}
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

      {!!adjusting && (
        <PhotoAdjuster
          uri={adjusting}
          onCancel={() => setAdjusting('')}
          onDone={(photo) => {
            setSource(adjusting);
            setAvatar(photo);
            setAdjusting('');
          }}
        />
      )}
    </>
  );
};
