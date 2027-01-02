import React from 'react';
import { View } from 'react-native';
import type { ParsedBillItem } from '../lib/scannerEngine';
import { useAppStore } from '../lib/store';
import { useFieldErrors } from '../lib/useFieldErrors';
import { formatPaise, parseAmount } from '../lib/utils';
import { useFields } from '../stores/useFields';
import { useStyles } from '../styles/useStyles';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Modal } from './ui/Modal';
import { SelectField } from './ui/SelectField';
import { Text } from './ui/Text';

interface Props {
  /** Null for an item the scan missed */
  item: ParsedBillItem | null;
  onSave: (item: ParsedBillItem) => void;
  onRemove: () => void;
  onClose: () => void;
}

const NEW = 'new';

/** Corrects one line of a scanned supplier bill, or adds one */
export const BillItemEditor: React.FC<Props> = ({ item, onSave, onRemove, onClose }) => {
  const { products } = useAppStore('products');
  const { s } = useStyles();
  const { fail, field } = useFieldErrors();
  const [{ stockId, name, qty, rate }, { stockId: setStockId, name: setName, qty: setQty, rate: setRate }] = useFields(
    () => ({
      stockId: item?.matchedItemId || NEW,
      name: item?.description || '',
      qty: item ? String(item.qty) : '1',
      rate: item ? String(item.rate / 100) : '',
    }),
  );
  const isNew = stockId === NEW;
  const quantity = parseAmount(qty);
  const ratePaise = Math.round(parseAmount(rate) * 100);

  const save = () => {
    const product = products.find((p) => p.id === stockId);
    if (!product && !name.trim()) return fail('name', 'Enter the product name.');
    if (quantity <= 0) return fail('qty', 'Enter more than 0.');
    if (ratePaise <= 0) return fail('rate', 'Enter the cost of one unit.');
    onSave({
      description: product ? item?.description || product.name : name.trim(),
      qty: quantity,
      rate: ratePaise,
      lineTotal: Math.round(quantity * ratePaise),
      matchedItemId: product?.id,
    });
  };

  return (
    <Modal visible title={item ? 'Change Item' : 'Add Item'} onClose={onClose}>
      <SelectField
        label="Item in Your Stock"
        value={stockId}
        options={[
          { value: NEW, label: 'New item' },
          ...products.map((p) => ({ value: p.id, label: p.name, detail: `${p.stockQuantity} in stock` })),
        ]}
        onChangeText={setStockId}
      />
      {isNew && <Input label="Product Name *" value={name} {...field('name', setName)} />}
      <View style={[s.horizontal, s.gap10]}>
        <View style={s.fill}>
          <Input label="Quantity *" value={qty} {...field('qty', setQty)} keyboardType="numeric" />
        </View>
        <View style={s.fill}>
          <Input label="Cost of One (₹) *" value={rate} {...field('rate', setRate)} keyboardType="numeric" />
        </View>
      </View>
      <Text style={[s.bodyText, s.mb14]}>Item total: {formatPaise(Math.round(quantity * ratePaise))}</Text>
      <View style={[s.horizontal, s.gap10]}>
        {item && <Button title="Remove" variant="outline" style={s.fill} onPress={onRemove} />}
        <Button title="Save Item" style={s.fill} onPress={save} />
      </View>
    </Modal>
  );
};
