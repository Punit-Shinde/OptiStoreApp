import { useEffect } from 'react';
import { View, ScrollView } from 'react-native';
import { BarcodeCamera } from '../../components/BarcodeCamera';
import { DynamicUpiModal } from '../../components/DynamicUpiModal';
import { HeroCard } from '../../components/ui/HeroCard';
import { useAppStore } from '../../lib/store';
import { billingStyles as styles } from '../../styles/screens/billing';
import { useStyles } from '../../styles/useStyles';
import { CounterHeader } from './components/CounterHeader';
import { SearchResults } from './components/SearchResults';
import { CustomerCard } from './components/CustomerCard';
import { QuickItems } from './components/QuickItems';
import { CartCard } from './components/CartCard';
import { CheckoutFooter } from './components/CheckoutFooter';
import { CustomerPickerModal } from './components/CustomerPickerModal';
import { PaymentModal } from './components/PaymentModal';
import { ReceiptModal } from './components/ReceiptModal';
import { useBill } from './hooks/useBill';
import { useProductSearch } from './hooks/useProductSearch';
import { useCustomerPicker } from './hooks/useCustomerPicker';
import { useReceipt } from './hooks/useReceipt';
import { useCheckout } from './hooks/useCheckout';

/** The billing counter: search, cart, customer and payment */
export function BillingScreen({ onFooterHeight }: { onFooterHeight: (height: number) => void }) {
  const { businessProfile, t } = useAppStore();
  const { s } = useStyles();

  const bill = useBill();
  const productSearch = useProductSearch(bill);
  const customerPicker = useCustomerPicker();
  const receipt = useReceipt();
  const checkout = useCheckout(bill, receipt);
  const { cart } = bill;
  const { searchQuery, cameraVisible, isScanningActive, handleBarcodeScanned, setCameraVisible } = productSearch;
  const { activeUpiTender, upiModalVisible, setUpiModalVisible, processCheckoutFinal } = checkout;

  useEffect(() => () => onFooterHeight(0), [onFooterHeight]);
  return (
    <View style={[styles.container, s.fillCanvas]}>
      {/* 1. Header Search Bar with Embedded Camera Barcode Trigger */}
      <CounterHeader bill={bill} productSearch={productSearch} />

      <ScrollView
        style={s.fill}
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Makes way for the cart as soon as a bill starts */}
        {cart.length === 0 && !searchQuery ? (
          <HeroCard picture="billing" title={t.navigation.pos} subtitle={t.hero.billing} />
        ) : null}

        {/* Instant Search Matches Overlay Card */}
        <SearchResults bill={bill} productSearch={productSearch} />

        {/* 2. Customer Selector (Compact Walk-in vs Khata Account) */}
        <CustomerCard bill={bill} customerPicker={customerPicker} />

        {/* 3. Fast-Moving Items Grid (When Cart is Empty) */}
        {cart.length === 0 ? (
          <QuickItems bill={bill} productSearch={productSearch} />
        ) : (
          /* 4. Cart Item Rows & Inline Controls (When Items in Cart) */
          <CartCard bill={bill} />
        )}
      </ScrollView>

      {/* 5. Checkout Action Footer (always visible) */}
      <CheckoutFooter bill={bill} checkout={checkout} onFooterHeight={onFooterHeight} />

      {/* 6. Customer Account Selection Modal */}
      <CustomerPickerModal bill={bill} customerPicker={customerPicker} />

      {/* 7. Camera Barcode Scanner Modal */}
      <BarcodeCamera
        visible={cameraVisible}
        scanning={isScanningActive}
        onScanned={handleBarcodeScanned}
        onClose={() => setCameraVisible(false)}
      />

      {/* 8. Split-Tender Payment Sheet Modal */}
      <PaymentModal bill={bill} checkout={checkout} />

      {/* 9. Dynamic NPCI UPI QR Modal */}
      {activeUpiTender && (
        <DynamicUpiModal
          visible={upiModalVisible}
          onClose={() => setUpiModalVisible(false)}
          vpa={businessProfile.upiId || ''}
          payeeName={businessProfile.tradeName || 'Store Counter'}
          amountPaise={activeUpiTender.upiPaise}
          invoiceNumber={activeUpiTender.previewInv}
          onPaymentConfirmed={async (upiRef) => {
            setUpiModalVisible(false);
            await processCheckoutFinal({
              cashPaise: activeUpiTender.cashPaise,
              upiPaise: activeUpiTender.upiPaise,
              khataPaise: activeUpiTender.khataPaise,
              upiRef,
            });
          }}
          onMarkPending={async () => {
            setUpiModalVisible(false);
            await processCheckoutFinal({
              cashPaise: activeUpiTender.cashPaise,
              upiPaise: activeUpiTender.upiPaise,
              khataPaise: activeUpiTender.khataPaise,
              upiRef: 'PENDING',
            });
          }}
        />
      )}

      {/* 10. Printable Tax Invoice Modal with Thermal Status */}
      <ReceiptModal receipt={receipt} />
    </View>
  );
}
