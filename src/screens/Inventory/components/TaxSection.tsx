import { View, TouchableOpacity } from 'react-native';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Input } from '../../../components/ui/Input';
import { Text, TextInput } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { inventoryStyles as styles } from '../../../styles/screens/inventory';
import { useStyles } from '../../../styles/useStyles';
import { TAX_SLABS } from '../types';

import type { ProductForm } from '../hooks/useProductForm';

interface TaxSectionProps {
  productForm: ProductForm;
}

/** SKU, HSN, barcode and GST slab */
export function TaxSection({ productForm }: TaxSectionProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const {
    showTaxDetails,
    sku,
    setSku,
    hsnCode,
    setHsnCode,
    barcode,
    setBarcode,
    handleOpenBarcodeScanner,
    taxSlab,
    setTaxSlab,
  } = productForm;

  return (
    showTaxDetails && (
      <View style={s.mb8}>
        <View style={[s.horizontal, s.gap12]}>
          <View style={s.fill}>
            <Input label="Item Code" value={sku} onChangeText={setSku} placeholder="Example: ACT-001" />
          </View>
          <View style={s.fill}>
            <Input label="HSN Code" value={hsnCode} onChangeText={setHsnCode} placeholder="Example: 8708" />
          </View>
        </View>

        {/* Barcode Input with Embedded Camera Trigger */}
        <View style={s.mb14}>
          <Text style={[styles.formLabel, s.text]}>Barcode</Text>
          <View style={[styles.barcodeInputRow, s.fillInput, s.lineInput]}>
            <TextInput
              placeholder="Scan or type barcode..."
              placeholderTextColor={colors.textTertiary}
              value={barcode}
              onChangeText={setBarcode}
              style={[styles.barcodeTextInput, s.text]}
            />
            <TouchableOpacity
              style={[styles.barcodeScanBtn, s.fillPrimary]}
              onPress={handleOpenBarcodeScanner}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Scan barcode"
            >
              <IconifyIcon name="lucide:camera" size={16} color={colors.onPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        <Text style={[styles.formLabel, s.text]}>GST Rate</Text>
        <View style={[styles.slabRow, s.mb14]}>
          {(TAX_SLABS.includes(taxSlab) ? TAX_SLABS : [...TAX_SLABS, taxSlab]).map((slab) => (
            <TouchableOpacity
              key={slab}
              style={[styles.slabBtn, taxSlab === slab ? s.fillSelected : [s.fillButton, s.lineInput]]}
              onPress={() => setTaxSlab(slab)}
              accessibilityRole="button"
              accessibilityState={{ selected: taxSlab === slab }}
            >
              <Text style={[s.size12, s.weight700, taxSlab === slab ? s.textSelected : s.text]}>{slab}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    )
  );
}
