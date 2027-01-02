import { View, Image, TouchableOpacity } from 'react-native';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Text, TextInput } from '../../../components/ui/Text';
import { getAbsoluteMediaPath } from '../../../lib/mediaEngine';
import { allowsParts } from '../../../lib/sellable';
import { useAppStore } from '../../../lib/store';
import { HIT_SLOP } from '../../../styles/global';
import { billingStyles as styles } from '../../../styles/screens/billing';
import { useStyles } from '../../../styles/useStyles';
import { typed, useFields } from '../../../stores/useFields';
import type { Product, InvoiceItem } from '../../../lib/store';

import type { Bill } from '../hooks/useBill';

interface CartRowProps {
  bill: Bill;
  item: InvoiceItem;
  productObj: Product | undefined;
}

/** One cart item with its quantity buttons */
export function CartRow({ bill, item, productObj }: CartRowProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const { removeFromCart, updateQuantity, setQuantity } = bill;
  const hasParts = allowsParts(item.unit);
  // What is being typed, which can be "0." on the way to 0.5. Null shows the quantity on the bill.
  const [{ typing }, { typing: setTyping }] = useFields(() => ({ typing: typed<string | null>(null) }));

  const typeQuantity = (text: string) => {
    const value = hasParts ? text.replace(',', '.').replace(/[^\d.]/g, '') : text.replace(/\D/g, '');
    const quantity = Number(value);
    // Too much for the stock: go back to what is on the bill
    setTyping(quantity > 0 && !setQuantity(item.productId, quantity) ? null : value);
  };
  const step = (delta: number) => {
    setTyping(null);
    updateQuantity(item.productId, delta);
  };

  return (
    <View style={[styles.cartRow, s.lineBottom]}>
      <View style={[styles.cartThumbWrap, s.fillRaisedStrong, s.line]}>
        {productObj?.imageUrl ? (
          <Image source={{ uri: getAbsoluteMediaPath(productObj.imageUrl) }} style={styles.cartThumbImg} />
        ) : (
          <IconifyIcon name="lucide:package" size={16} color={colors.textSecondary} />
        )}
      </View>

      <View style={styles.cartRowBody}>
        <View style={styles.cartRowLine}>
          <View style={styles.cartRowInfo}>
            <Text asIs style={[styles.cartRowName, s.text]}>
              {item.name}
            </Text>
            <Text style={[styles.cartRowUnitPrice, s.textMuted]}>
              ₹{item.price.toFixed(2)} / {item.unit || 'pcs'}
              {item.isWholesaleApplied ? ' (Wholesale)' : ''}
            </Text>
          </View>

          {/* Trash Delete Trigger */}
          <TouchableOpacity
            style={styles.trashBtn}
            hitSlop={HIT_SLOP}
            onPress={() => removeFromCart(item.productId)}
            activeOpacity={0.6}
            accessibilityLabel={`Remove ${item.name}`}
            accessibilityRole="button"
          >
            <IconifyIcon name="lucide:trash-2" size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={styles.cartRowLine}>
          {/* Monochromatic Squared Numeric Stepper */}
          <View style={styles.stepperContainer}>
            <TouchableOpacity
              style={[styles.stepperSquareBtn, s.fillButton, s.line]}
              onPress={() => step(-1)}
              accessibilityLabel={`Less ${item.name}`}
              accessibilityRole="button"
            >
              <Text style={[styles.stepperBtnText, s.text]}>-</Text>
            </TouchableOpacity>

            <TextInput
              style={[styles.stepperQtyText, styles.stepperQtyInput, s.fillInput, s.line, s.text]}
              value={typing ?? String(item.quantity)}
              onChangeText={typeQuantity}
              onBlur={() => setTyping(null)}
              keyboardType={hasParts ? 'decimal-pad' : 'number-pad'}
              maxLength={8}
              selectTextOnFocus
              accessibilityLabel={`Quantity of ${item.name}`}
            />

            <TouchableOpacity
              style={[styles.stepperSquareBtn, s.fillButton, s.line]}
              onPress={() => step(1)}
              accessibilityLabel={`More ${item.name}`}
              accessibilityRole="button"
            >
              <Text style={[styles.stepperBtnText, s.text]}>+</Text>
            </TouchableOpacity>
          </View>

          {/* Total Line Price */}
          <Text style={[styles.cartRowLineTotal, s.text]}>₹{item.total.toFixed(2)}</Text>
        </View>
      </View>
    </View>
  );
}
