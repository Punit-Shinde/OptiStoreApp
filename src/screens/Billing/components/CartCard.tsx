import { View, TouchableOpacity } from 'react-native';
import { Card } from '../../../components/ui/Card';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Text, TextInput } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { HIT_SLOP } from '../../../styles/global';
import { billingStyles as styles } from '../../../styles/screens/billing';
import { useStyles } from '../../../styles/useStyles';

import type { Bill } from '../hooks/useBill';
import { CartRow } from './CartRow';

interface CartCardProps {
  bill: Bill;
}

/** Items in the cart and the bill discount */
export function CartCard({ bill }: CartCardProps) {
  const { products, colors } = useAppStore('products', 'colors');
  const { s } = useStyles();
  const {
    totalItemsCount,
    clearCart,
    cart,
    showDiscount,
    numericDiscount,
    discountAmount,
    setDiscountAmount,
    setShowDiscount,
  } = bill;

  return (
    <Card>
      <View style={styles.cartHeaderRow}>
        <Text style={[styles.sectionHeading, s.textMuted]}>
          Items ({totalItemsCount} {totalItemsCount === 1 ? 'item' : 'items'})
        </Text>
        <TouchableOpacity hitSlop={HIT_SLOP} onPress={clearCart} accessibilityRole="button">
          <Text style={[styles.clearCartText, s.textDanger]}>Clear All</Text>
        </TouchableOpacity>
      </View>

      {cart.map((item) => {
        const productObj = products.find((p) => p.id === item.productId);
        return <CartRow key={item.productId} bill={bill} item={item} productObj={productObj} />;
      })}

      {/* Collapsible Discount Row */}
      {showDiscount || numericDiscount > 0 ? (
        <View style={[styles.discountBarRow, s.lineTop]}>
          <Text style={[styles.discountLabel, s.textMuted]}>Discount (₹):</Text>
          <TextInput
            value={discountAmount}
            onChangeText={setDiscountAmount}
            keyboardType="numeric"
            style={[styles.discountInputBox, s.fillRaisedStrong, s.line, s.text]}
            placeholder="0.00"
            placeholderTextColor={colors.textSecondary}
          />
        </View>
      ) : (
        <TouchableOpacity style={s.detailsToggle} onPress={() => setShowDiscount(true)} accessibilityRole="button">
          <IconifyIcon name="lucide:percent" size={14} color={colors.primary} />
          <Text style={s.detailsToggleText}>Add discount</Text>
        </TouchableOpacity>
      )}
    </Card>
  );
}
