import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { customAlert as Alert } from '../lib/customAlert';
import { capturePhotoFromCamera, pickImageFromGallery } from '../lib/imagePickerHelper';
import { useStyles } from '../styles/useStyles';
import { PhotoAdjuster } from './PhotoAdjuster';
import { Avatar, isPhoto } from './ui/Avatar';
import { Button } from './ui/Button';
import { IconifyIcon } from './ui/IconifyIcon';
import { useFields } from '../stores/useFields';

interface Props {
  /** What the picture is called on the buttons */
  noun: 'Photo' | 'Logo';
  value: string;
  /** Its first letters show while there is no picture */
  name: string;
  onChange: (value: string) => void;
}

/** Add, adjust or remove the profile photo or the store logo */
export const PhotoField: React.FC<Props> = ({ noun, value, name, onChange }) => {
  const { s, colors } = useStyles();
  const [{ picked, adjusting }, { picked: setPicked, adjusting: setAdjusting }] = useFields(() => ({
    // The picture as picked and the result it gave, so Adjust can still show the parts that were cut off
    picked: { source: '', result: '' },
    adjusting: '',
  }));
  const hasPhoto = isPhoto(value);
  const isLogo = noun === 'Logo';

  const upload = () => {
    const open = (pick: (crop: boolean) => Promise<string | null>) => async () => {
      const uri = await pick(false);
      if (uri) setAdjusting(uri);
    };
    Alert.alert(isLogo ? 'Store Logo' : 'Profile Photo', 'Take a new photo or choose one.', [
      { text: 'Take Photo', onPress: open(capturePhotoFromCamera) },
      { text: 'Choose from Gallery', onPress: open(pickImageFromGallery) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };
  const adjust = () => setAdjusting(picked.result === value && picked.source ? picked.source : value);

  return (
    <>
      <View style={s.photoRow}>
        <TouchableOpacity
          onPress={hasPhoto ? adjust : upload}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={`${hasPhoto ? 'Adjust' : 'Add a'} ${noun.toLowerCase()}`}
        >
          <Avatar value={value} name={name || 'OS'} size={isLogo ? 'logo' : 'large'} />
          <View style={s.photoBadge}>
            <IconifyIcon name={hasPhoto ? 'lucide:edit-3' : 'lucide:camera'} size={14} color={colors.onPrimary} />
          </View>
        </TouchableOpacity>
        <View style={s.photoButtons}>
          <Button title={`${hasPhoto ? 'Change' : 'Upload'} ${noun}`} variant="outline" size="sm" onPress={upload} />
          {hasPhoto && <Button title="Adjust" variant="outline" size="sm" onPress={adjust} />}
          {!!value && (
            <Button title="Remove" variant="outline" size="sm" textStyle={s.textDanger} onPress={() => onChange('')} />
          )}
        </View>
      </View>

      {!!adjusting && (
        <PhotoAdjuster
          uri={adjusting}
          logo={isLogo}
          onCancel={() => setAdjusting('')}
          onDone={(photo) => {
            setPicked({ source: adjusting, result: photo });
            onChange(photo);
            setAdjusting('');
          }}
        />
      )}
    </>
  );
};
