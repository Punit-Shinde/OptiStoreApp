import { useCallback, useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { View, ScrollView } from 'react-native';
import { BarcodeCamera } from '../../components/BarcodeCamera';
import { DynamicUpiModal } from '../../components/DynamicUpiModal';
import { HeroCard } from '../../components/ui/HeroCard';
import { Tabs } from '../../components/ui/Tabs';
import { UndoNote } from '../../components/ui/UndoNote';
import { useAppStore } from '../../lib/store';
import { tourScrollRef } from '../../lib/tourTargets';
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

interface BillingScreenProps {
  /** Counter / invoices switch, shown in the top card */
  tabs: ReactNode;
  onAddProduct: () => void;
}

/** The billing counter: search, cart, customer and payment */
export function BillingScreen({ tabs, onAddProduct }: BillingScreenProps) {
  const { businessProfile, businessConfig, t } = useAppStore('businessProfile', 'businessConfig', 't');
  const { s } = useStyles();

  const bill = useBill();
  const productSearch = useProductSearch(bill);
  const customerPicker = useCustomerPicker();
  const receipt = useReceipt();
  const checkout = useCheckout(bill, receipt);
  const { cart, channel, setChannel } = bill;
  const { searchQuery, cameraVisible, isScanningActive, handleBarcodeScanned, setCameraVisible } = productSearch;
  const { activeUpiTender, upiModalVisible, setUpiModalVisible, processCheckoutFinal } = checkout;

  // While searching, the search box moves to the top so the matches are not behind the keyboard
  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  const pageRef = useCallback((node: ComponentRef<typeof ScrollView> | null) => {
    page.current = node;
    tourScrollRef('billing.scroll')(node);
  }, []);
  const topHeight = useRef(0);
  const searching = !!searchQuery;
  useEffect(() => {
    page.current?.scrollTo({ y: searching ? topHeight.current : 0, animated: false });
  }, [searching]);

  const switches = (
    <>
      {tabs}
      {businessConfig.showPOSChannelToggle ? (
        <Tabs
          options={[
            { value: 'retail', label: 'Retail' },
            { value: 'wholesale', label: 'Wholesale' },
          ]}
          value={channel}
          onChange={setChannel}
        />
      ) : null}
    </>
  );

  return (
    <View style={[styles.container, s.fillCanvas]}>
      <ScrollView
        ref={pageRef}
        style={s.fill}
        contentContainerStyle={styles.scrollBody}
        stickyHeaderIndices={[1]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* 1. Top card */}
        <View
          style={styles.pageTop}
          onLayout={(e) => {
            topHeight.current = e.nativeEvent.layout.height;
          }}
        >
          <HeroCard picture="billing" title={t.navigation.pos} subtitle={t.hero.billing}>
            {switches}
          </HeroCard>
        </View>

        {/* Search and barcode. Stays in view while the page scrolls. */}
        <CounterHeader productSearch={productSearch} />

        <View style={styles.pageBody}>
          {/* Instant Search Matches Overlay Card */}
          <SearchResults bill={bill} productSearch={productSearch} />

          {/* 2. Customer Selector (Compact Walk-in vs Khata Account) */}
          <CustomerCard bill={bill} customerPicker={customerPicker} />

          {/* 3. Fast-Moving Items Grid (When Cart is Empty) */}
          {cart.length === 0 ? (
            <>
              {bill.clearedCart ? <UndoNote text="All items removed from the bill." onUndo={bill.undoClear} /> : null}
              <QuickItems bill={bill} productSearch={productSearch} onAddProduct={onAddProduct} />
            </>
          ) : (
            /* 4. Cart Item Rows & Inline Controls (When Items in Cart) */
            <>
              <CartCard bill={bill} />
              {/* 5. Total and Charge, under the cart */}
              <CheckoutFooter bill={bill} checkout={checkout} />
            </>
          )}
        </View>
      </ScrollView>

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
