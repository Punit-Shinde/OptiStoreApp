import { View, TouchableOpacity } from 'react-native';
import { Button } from '../../../components/ui/Button';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Input } from '../../../components/ui/Input';
import { SelectField } from '../../../components/ui/SelectField';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { inventoryStyles as styles } from '../../../styles/screens/inventory';
import { useStyles } from '../../../styles/useStyles';

import type { ProductForm } from '../hooks/useProductForm';

interface RecipeBuilderProps {
  productForm: ProductForm;
}

/** Raw materials used to make one unit */
export function RecipeBuilder({ productForm }: RecipeBuilderProps) {
  const { colors, products } = useAppStore();
  const { s } = useStyles();
  const {
    itemType,
    bom,
    handleRemoveBomItem,
    availableBomCandidates,
    selectedBomCandidateId,
    setSelectedBomCandidateId,
    bomQtyRequired,
    field,
    setBomQtyRequired,
    handleAddBomItem,
  } = productForm;

  return (
    itemType === 'manufactured' && (
      <View style={[styles.bomContainer, s.fillSurface, s.line]}>
        <View style={[s.row, s.gap6, s.mb8]}>
          <IconifyIcon name="lucide:sparkles" size={16} color={colors.primary} />
          <Text style={[styles.bomTitle, s.text]}>Recipe / Bill of Materials (BOM)</Text>
        </View>
        <Text style={[styles.bomDesc, s.textMuted]}>
          Add raw material or trading components deducted whenever 1 unit of this finished item is produced.
        </Text>

        {bom.length > 0 ? (
          <View style={styles.bomList}>
            {bom.map((b, idx) => {
              const compProduct = products.find((p) => p.id === b.componentProductId);
              return (
                <View key={b.componentProductId + idx} style={[styles.bomItemRow, s.line, s.fillCard]}>
                  <View style={s.fill}>
                    <Text style={[styles.bomItemName, s.text]}>{compProduct?.name || 'Unknown Component'}</Text>
                    <Text style={[styles.bomItemMeta, s.textMuted]}>
                      Requires: {b.quantity} {compProduct?.unit || 'PCS'} per finished unit
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => handleRemoveBomItem(idx)} style={styles.bomItemDeleteBtn}>
                    <IconifyIcon name="lucide:trash-2" size={16} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        ) : (
          <Text style={[styles.bomEmptyText, s.textFaint]}>
            No component items added yet. Select a raw material below.
          </Text>
        )}

        {availableBomCandidates.length > 0 ? (
          <View style={[styles.bomAddSection, s.divided]}>
            <SelectField
              label="Component"
              value={selectedBomCandidateId}
              options={availableBomCandidates.map((c) => ({
                value: c.id,
                label: c.name,
                detail: `${c.stockQuantity} ${c.unit || 'PCS'} in stock`,
              }))}
              onChangeText={setSelectedBomCandidateId}
            />

            <View style={styles.bomAddInputsRow}>
              <View style={s.fill}>
                <Input
                  label="Qty Required"
                  value={bomQtyRequired}
                  {...field('bomQty', setBomQtyRequired)}
                  keyboardType="numeric"
                  placeholder="1"
                  containerStyle={s.mb0}
                />
              </View>
              <Button
                title="+ Add to Recipe"
                variant="secondary"
                size="sm"
                style={[s.selfEnd, s.h48]}
                onPress={handleAddBomItem}
              />
            </View>
          </View>
        ) : (
          <Text style={[styles.bomEmptyText, s.textWarning]}>
            No raw materials or trading goods available to link. Add raw materials first.
          </Text>
        )}
      </View>
    )
  );
}
