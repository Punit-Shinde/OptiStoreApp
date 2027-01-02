import { View, TouchableOpacity } from 'react-native';
import { Button } from '../../../components/ui/Button';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { SelectField } from '../../../components/ui/SelectField';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { inventoryStyles as styles } from '../../../styles/screens/inventory';
import { useStyles } from '../../../styles/useStyles';
import { UNIT_OPTIONS } from '../types';

import type { ProductForm } from '../hooks/useProductForm';
import { ProductPhotoField } from './ProductPhotoField';
import { TaxSection } from './TaxSection';
import { CostSection } from './CostSection';

interface ProductFormModalProps {
  productForm: ProductForm;
}

/** Add or edit a product */
export function ProductFormModal({ productForm }: ProductFormModalProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const {
    productModalVisible,
    editingId,
    setProductModalVisible,
    name,
    field,
    setName,
    sellingPrice,
    setSellingPrice,
    stockQuantity,
    setStockQuantity,
    category,
    categoryOptions,
    setCategory,
    reorderLevel,
    setReorderLevel,
    unit,
    setUnit,
    setShowTaxDetails,
    showTaxDetails,
    setShowAdvancedDetails,
    showAdvancedDetails,
    handleSaveProduct,
    handleDeleteProduct,
  } = productForm;

  return (
    <Modal
      visible={productModalVisible}
      title={editingId ? 'Edit Product' : 'Add New Product'}
      onClose={() => setProductModalVisible(false)}
    >
      {/* Product Photo Selector with Sandboxing */}
      <ProductPhotoField productForm={productForm} />

      <Input label="Product Name *" value={name} {...field('name', setName)} placeholder="Example: Activa Seat Cover" />

      <View style={[s.horizontal, s.gap12]}>
        <View style={s.fill}>
          <Input
            label="Selling Price (₹) *"
            value={sellingPrice}
            onChangeText={setSellingPrice}
            keyboardType="numeric"
            placeholder="0.00"
          />
        </View>
        <View style={s.fill}>
          <Input
            label="Current Stock"
            value={stockQuantity}
            onChangeText={setStockQuantity}
            keyboardType="numeric"
            placeholder="0"
          />
        </View>
      </View>

      <View style={[s.horizontal, s.gap12]}>
        <View style={s.fill}>
          <SelectField
            label="Category"
            value={category}
            options={categoryOptions}
            onChangeText={setCategory}
            allowNew
          />
        </View>
        <View style={s.fill}>
          <Input
            label="Alert When Stock Is"
            value={reorderLevel}
            onChangeText={setReorderLevel}
            keyboardType="numeric"
            placeholder="5"
          />
        </View>
      </View>

      {/* Unit of Measure Selector */}
      <Text style={[styles.formLabel, s.text]}>Sold In</Text>
      <View style={[styles.slabRow, s.mb14]}>
        {UNIT_OPTIONS.map((u) => (
          <TouchableOpacity
            key={u}
            style={[styles.slabBtn, unit.toUpperCase() === u ? s.fillSelected : [s.fillButton, s.lineInput]]}
            onPress={() => setUnit(u)}
            accessibilityRole="button"
            accessibilityState={{ selected: unit.toUpperCase() === u }}
          >
            <Text style={[s.size12, s.weight700, unit.toUpperCase() === u ? s.textSelected : s.text]}>{u}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Collapsible Section 1: Barcode, SKU & GST */}
      <TouchableOpacity
        style={s.sectionGroupToggle}
        onPress={() => setShowTaxDetails((v) => !v)}
        accessibilityState={{ expanded: showTaxDetails }}
        accessibilityRole="button"
      >
        <View style={[s.row, s.gap8]}>
          <IconifyIcon name="lucide:scan-barcode" size={16} color={colors.primary} />
          <Text style={s.sectionGroupTitle}>Barcode, Item Code and GST</Text>
        </View>
        <IconifyIcon
          name={showTaxDetails ? 'lucide:chevron-up' : 'lucide:chevron-down'}
          size={18}
          color={colors.textSecondary}
        />
      </TouchableOpacity>

      <TaxSection productForm={productForm} />

      {/* Collapsible Section 2: Cost, Wholesale, Supplier & BOM */}
      <TouchableOpacity
        style={s.sectionGroupToggle}
        onPress={() => setShowAdvancedDetails((v) => !v)}
        accessibilityState={{ expanded: showAdvancedDetails }}
        accessibilityRole="button"
      >
        <View style={[s.row, s.gap8]}>
          <IconifyIcon name="lucide:layers" size={16} color={colors.primary} />
          <Text style={s.sectionGroupTitle}>Cost, Wholesale, Supplier and Recipe</Text>
        </View>
        <IconifyIcon
          name={showAdvancedDetails ? 'lucide:chevron-up' : 'lucide:chevron-down'}
          size={18}
          color={colors.textSecondary}
        />
      </TouchableOpacity>

      <CostSection productForm={productForm} />

      <Button
        title={editingId ? 'Save Changes' : 'Add Product'}
        variant="primary"
        style={s.mt16}
        onPress={handleSaveProduct}
      />

      {editingId && (
        <Button
          title="Delete Product"
          icon={<IconifyIcon name="lucide:trash-2" size={14} color={colors.danger} />}
          variant="ghost"
          style={s.mt8}
          textStyle={s.textDanger}
          onPress={() => handleDeleteProduct(editingId, name)}
        />
      )}
    </Modal>
  );
}
