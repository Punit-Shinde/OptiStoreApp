import { View, TouchableOpacity, Image } from 'react-native';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Text } from '../../../components/ui/Text';
import { promptProductImageOptions } from '../../../lib/imagePickerHelper';
import { compressAndStoreMedia, getAbsoluteMediaPath } from '../../../lib/mediaEngine';
import { useAppStore } from '../../../lib/store';
import { inventoryStyles as styles } from '../../../styles/screens/inventory';
import { useStyles } from '../../../styles/useStyles';

import type { ProductForm } from '../hooks/useProductForm';

interface ProductPhotoFieldProps {
  productForm: ProductForm;
}

/** Photo picker in the product form */
export function ProductPhotoField({ productForm }: ProductPhotoFieldProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const { setImageUrl, imageUrl } = productForm;

  return (
    <View style={styles.modalImageSection}>
      <TouchableOpacity
        style={[styles.modalImagePicker, s.fillInput, s.line]}
        onPress={() => {
          promptProductImageOptions(async (newUri) => {
            if (newUri) {
              try {
                const sandboxed = await compressAndStoreMedia(newUri, 'PRODUCT');
                setImageUrl(sandboxed);
              } catch (err) {
                console.warn('[Inventory] Image compression error:', err);
                setImageUrl(newUri);
              }
            } else {
              setImageUrl('');
            }
          }, !!imageUrl);
        }}
        activeOpacity={0.7}
        accessibilityRole="button"
      >
        {imageUrl ? (
          <Image source={{ uri: getAbsoluteMediaPath(imageUrl) }} style={styles.modalImagePreview} />
        ) : (
          <View style={styles.modalImagePlaceholder}>
            <IconifyIcon name="lucide:camera" size={24} color={colors.primary} />
            <Text style={[styles.modalImagePlaceholderText, s.text]}>Tap to Add Product Photo</Text>
            <Text style={[styles.modalImageSubText, s.textMuted]}>JPG or PNG from your camera or gallery</Text>
          </View>
        )}
      </TouchableOpacity>
      {imageUrl ? (
        <TouchableOpacity style={styles.modalRemoveImageBtn} onPress={() => setImageUrl('')} accessibilityRole="button">
          <IconifyIcon name="lucide:trash-2" size={13} color={colors.danger} />
          <Text style={[styles.modalRemoveImageText, s.textDanger]}>Remove Photo</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}
