import { View, TouchableOpacity } from 'react-native';
import { Input } from '../../../components/ui/Input';
import { SelectField } from '../../../components/ui/SelectField';
import { Text } from '../../../components/ui/Text';
import { type ItemType, useAppStore } from '../../../lib/store';
import { inventoryStyles as styles } from '../../../styles/screens/inventory';
import { useStyles } from '../../../styles/useStyles';

import type { ProductForm } from '../hooks/useProductForm';
import { RecipeBuilder } from './RecipeBuilder';

interface CostSectionProps {
  productForm: ProductForm;
}

/** Cost, wholesale price, supplier and item type */
export function CostSection({ productForm }: CostSectionProps) {
  const { suppliers } = useAppStore('suppliers');
  const { s } = useStyles();
  const {
    showAdvancedDetails,
    costPrice,
    setCostPrice,
    wholesalePrice,
    setWholesalePrice,
    wholesaleMinQty,
    setWholesaleMinQty,
    supplierId,
    setSupplierId,
    itemType,
    setItemType,
  } = productForm;

  return (
    showAdvancedDetails && (
      <View style={s.mb8}>
        <View style={[s.horizontal, s.gap12]}>
          <View style={s.fill}>
            <Input
              label="Cost Price (₹)"
              value={costPrice}
              onChangeText={setCostPrice}
              keyboardType="numeric"
              placeholder="0.00"
            />
          </View>
          <View style={s.fill}>
            <Input
              label="Wholesale (₹)"
              value={wholesalePrice}
              onChangeText={setWholesalePrice}
              keyboardType="numeric"
              placeholder="Optional"
            />
          </View>
        </View>

        <Input
          label="Wholesale From (Qty)"
          value={wholesaleMinQty}
          onChangeText={setWholesaleMinQty}
          keyboardType="numeric"
          placeholder="10"
        />

        <SelectField
          label="Supplier"
          value={supplierId}
          options={[
            { value: '', label: 'No supplier' },
            ...suppliers.map((p) => ({ value: p.id, label: p.name, detail: p.phone })),
          ]}
          onChangeText={setSupplierId}
        />

        {/* Item Classification Type */}
        <Text style={[styles.formLabel, s.text]}>Type of Item</Text>
        <View style={styles.typeRow}>
          {(['trading_good', 'manufactured', 'raw_material'] as ItemType[]).map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.typeBtn, itemType === t ? s.fillSelected : [s.fillButton, s.lineInput]]}
              onPress={() => setItemType(t)}
              accessibilityRole="button"
              accessibilityState={{ selected: itemType === t }}
            >
              <Text style={[s.size12, s.weight700, itemType === t ? s.textSelected : s.text]}>
                {t === 'trading_good' ? 'Buy and sell' : t === 'manufactured' ? 'I make it' : 'Raw material'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Bill of Materials (BOM) Recipe Builder */}
        <RecipeBuilder productForm={productForm} />
      </View>
    )
  );
}
