import { TouchableOpacity, Image, View } from 'react-native';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Text } from '../../../components/ui/Text';
import { promptProductImageOptions } from '../../../lib/imagePickerHelper';
import { compressAndStoreMedia } from '../../../lib/mediaEngine';
import { useAppStore } from '../../../lib/store';
import { inventoryStyles as styles } from '../../../styles/screens/inventory';
import { useStyles } from '../../../styles/useStyles';
import type { Product } from '../../../lib/store';

interface ProductPhotoProps {
  product: Product;
  resolvedImageUri: string;
}

/** Product photo. Tap to add, change or remove it. */
export function ProductPhoto({ product, resolvedImageUri }: ProductPhotoProps) {
  const { updateProduct, colors } = useAppStore('updateProduct', 'colors');
  const { s } = useStyles();

  return (
    <TouchableOpacity
      style={[styles.productThumbWrap, s.fillInput, s.line]}
      onPress={() => {
        promptProductImageOptions(async (newUri) => {
          if (newUri) {
            try {
              const sandboxedPath = await compressAndStoreMedia(newUri, 'PRODUCT');
              await updateProduct(product.id, { imageUrl: sandboxedPath });
            } catch (err) {
              console.warn('[Inventory] Media compression error:', err);
              await updateProduct(product.id, { imageUrl: newUri });
            }
          } else {
            await updateProduct(product.id, { imageUrl: '' });
          }
        }, !!product.imageUrl);
      }}
      activeOpacity={0.7}
      accessibilityRole="button"
    >
      {resolvedImageUri ? (
        <Image source={{ uri: resolvedImageUri }} style={styles.productThumbImg} />
      ) : (
        <View style={styles.productThumbPlaceholder}>
          <IconifyIcon name="lucide:camera" size={16} color={colors.textTertiary} />
          <Text style={[styles.productThumbPlaceholderText, s.textFaint]}>+ Photo</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}
