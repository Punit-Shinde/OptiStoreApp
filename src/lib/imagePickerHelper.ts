import * as ImagePicker from 'expo-image-picker';
import { showAlert } from './customAlert';

/**
 * Request library permission and open system gallery
 */
export async function pickImageFromGallery(crop = true): Promise<string | null> {
  try {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      showAlert('Permission Required', 'Permission to access photo gallery is required to choose a photo.');
      return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: crop,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      return result.assets[0].uri;
    }
  } catch (err) {
    console.warn('[ImagePicker] Gallery error:', err);
    showAlert('Error', 'Unable to pick image from gallery.');
  }
  return null;
}

/**
 * Request camera permission and launch camera
 */
export async function capturePhotoFromCamera(crop = true): Promise<string | null> {
  try {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    if (!permissionResult.granted) {
      showAlert('Permission Required', 'Permission to access camera is required to take a photo.');
      return null;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: crop,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      return result.assets[0].uri;
    }
  } catch (err) {
    console.warn('[ImagePicker] Camera error:', err);
    showAlert('Error', 'Unable to capture photo from camera.');
  }
  return null;
}

/**
 * Presents options to capture photo, select from library, or remove image
 */
export function promptProductImageOptions(
  onSelect: (uri: string | null) => void,
  hasExistingImage: boolean = false
) {
  const buttons: {
    text: string;
    style?: 'default' | 'cancel' | 'destructive';
    onPress?: () => void;
  }[] = [
    {
      text: 'Take Photo',
      onPress: async () => {
        const uri = await capturePhotoFromCamera();
        if (uri) onSelect(uri);
      },
    },
    {
      text: 'Choose from Gallery',
      onPress: async () => {
        const uri = await pickImageFromGallery();
        if (uri) onSelect(uri);
      },
    },
  ];

  if (hasExistingImage) {
    buttons.push({
      text: 'Remove Image',
      style: 'destructive',
      onPress: () => onSelect(null),
    });
  }

  buttons.push({ text: 'Cancel', style: 'cancel' });

  showAlert('Product Image', 'Capture or choose a photo for this product', buttons, { type: 'image' });
}
