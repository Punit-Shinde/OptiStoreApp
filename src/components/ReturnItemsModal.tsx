import React, { useEffect } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { getOpenShiftId } from '../lib/counterData';
import { customAlert as Alert } from '../lib/customAlert';
import { getDatabase } from '../lib/db';
import { getRefundPaise, loadReturnLines, type RefundMode, type ReturnLine } from '../lib/returnEngine';
import { type Invoice, useAppStore } from '../lib/store';
import { billingStyles } from '../styles/screens/billing';
import { payrollStyles } from '../styles/screens/payroll';
import { useStyles } from '../styles/useStyles';
import { Button } from './ui/Button';
import { IconifyIcon } from './ui/IconifyIcon';
import { Modal } from './ui/Modal';
import { Tabs } from './ui/Tabs';
import { Text } from './ui/Text';
import { useStore } from 'zustand';
import { useOwnResource } from '../stores/useResource';
import { typed, useFields } from '../stores/useFields';

interface Props {
  /** The bill the items were sold on. Null keeps this closed. */
  bill: Invoice | null;
  onClose: () => void;
}

/** Takes back some or all items of a bill, and refunds the customer */
export const ReturnItemsModal: React.FC<Props> = ({ bill, onClose }) => {
  const { customers, businessConfig, featureFlags, returnItems, setActiveTab, t } = useAppStore(
    'customers',
    'businessConfig',
    'featureFlags',
    'returnItems',
    'setActiveTab',
    't',
  );
  const { s, colors } = useStyles();
  const bought = useOwnResource<ReturnLine[]>();
  const lines = useStore(bought, (state) => state.data) ?? [];
  const [{ chosen, refundMode, restock }, { chosen: setChosen, refundMode: setRefundMode, restock: setRestock }] =
    useFields(() => ({
      chosen: typed<Record<string, number>>({}),
      refundMode: typed<RefundMode>('CASH'),
      restock: true,
    }));

  const billId = bill?.id;
  const wasUdhar = bill?.paymentMethod === 'Khata' || !!bill?.khataAmount || !!bill?.wasUdhar;
  const hasCustomer = customers.some((c) => c.id === bill?.customerId);
  // Food made to order cannot go back on the shelf
  const canRestock = !businessConfig.deductRawMaterialsOnSale;

  useEffect(() => {
    if (!billId) return;
    bought.reset();
    setChosen({});
    setRestock(canRestock);
    setRefundMode(wasUdhar ? 'KHATA' : 'CASH');
    bought
      .run(async () => loadReturnLines(await getDatabase(), billId))
      .then(() => {
        const { status, error } = bought.getState();
        if (status === 'error') Alert.alert('Bill Not Opened', error || 'Please try again.');
      });
    return bought.cancel;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- starts afresh only for another bill
  }, [billId]);

  const left = (line: ReturnLine) => Math.round((line.sold - line.returned) * 1000) / 1000;
  const choose = (line: ReturnLine, qty: number) =>
    setChosen((prev) => ({ ...prev, [line.lineId]: Math.min(left(line), Math.max(0, qty)) }));
  const refundPaise = lines.reduce((sum, line) => sum + getRefundPaise(line, chosen[line.lineId] || 0), 0);
  const hasChosen = lines.some((line) => chosen[line.lineId] > 0);
  const refund = `₹${(refundPaise / 100).toFixed(2)}`;

  const save = async () => {
    if (!bill) return;
    try {
      const needsOpenShift = featureFlags.enableCashRegister;
      if (refundMode === 'CASH' && needsOpenShift && !(await getOpenShiftId())) {
        Alert.alert(t.alerts.shiftRequiredTitle, 'Open the cash drawer before giving cash back.', [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Open Cash Drawer',
            onPress: () => {
              onClose();
              setActiveTab('Register');
            },
          },
        ]);
        return;
      }
      const { noteNumber } = await returnItems({
        billId: bill.id,
        items: lines.map((line) => ({ lineId: line.lineId, qty: chosen[line.lineId] || 0 })),
        refundMode,
        restock,
        needsOpenShift,
      });
      onClose();
      const refunded = {
        CASH: `Give ${refund} in cash to the customer.`,
        UPI: `Send ${refund} to the customer by UPI. The app does not send it for you.`,
        KHATA: `${refund} was taken off ${bill.customerName}'s Khata.`,
      }[refundMode];
      Alert.alert('Return Saved', `${refunded}\n\nReturn slip ${noteNumber} is saved with the bill.`);
    } catch (err: any) {
      Alert.alert('Return Not Saved', err?.message || 'Please try again.');
    }
  };

  const modes: { value: RefundMode; label: string }[] = [
    { value: 'CASH', label: 'Cash' },
    { value: 'UPI', label: 'UPI' },
    ...(hasCustomer && featureFlags.enableKhataCRM ? [{ value: 'KHATA' as const, label: 'Khata' }] : []),
  ];

  return (
    <Modal visible={!!bill} title={`Return Items: ${bill?.invoiceNumber || ''}`} onClose={onClose}>
      <View style={billingStyles.returnHeader}>
        <Text style={s.menuDetail}>How many came back?</Text>
        <TouchableOpacity
          style={billingStyles.returnAll}
          onPress={() => setChosen(Object.fromEntries(lines.map((line) => [line.lineId, left(line)])))}
          accessibilityRole="button"
        >
          <Text style={s.linkText}>Return All</Text>
        </TouchableOpacity>
      </View>

      {lines.map((line) => {
        const qty = chosen[line.lineId] || 0;
        const max = left(line);
        return (
          <View key={line.lineId} style={[billingStyles.returnRow, s.lineBottom]}>
            <View style={s.fill}>
              <Text asIs style={[billingStyles.cartRowName, s.text]}>
                {line.name}
              </Text>
              <Text style={s.menuDetail}>
                Sold {line.sold}
                {line.returned > 0 ? `, ${line.returned} already returned` : ''}
              </Text>
            </View>
            {max > 0 && (
              <View style={billingStyles.stepperContainer}>
                <TouchableOpacity
                  style={[billingStyles.returnStep, s.fillButton, s.line]}
                  onPress={() => choose(line, Math.ceil(qty) - 1)}
                  accessibilityRole="button"
                  accessibilityLabel={`Return fewer ${line.name}`}
                >
                  <Text style={[billingStyles.stepperBtnText, s.text]}>-</Text>
                </TouchableOpacity>
                <Text style={[billingStyles.stepperQtyText, s.text]}>{qty}</Text>
                <TouchableOpacity
                  style={[billingStyles.returnStep, s.fillButton, s.line]}
                  onPress={() => choose(line, qty + 1)}
                  accessibilityRole="button"
                  accessibilityLabel={`Return more ${line.name}`}
                >
                  <Text style={[billingStyles.stepperBtnText, s.text]}>+</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        );
      })}

      {canRestock && (
        <TouchableOpacity
          style={[payrollStyles.toggleRow, billingStyles.returnToggle, s.fillElevated]}
          onPress={() => setRestock(!restock)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: restock }}
        >
          <IconifyIcon name={restock ? 'lucide:check-square' : 'lucide:square'} size={18} color={colors.text} />
          <Text style={[payrollStyles.toggleText, s.text]}>Put back in stock (turn off if damaged)</Text>
        </TouchableOpacity>
      )}

      <Text style={[s.menuDetail, s.mt12, s.mb8]}>
        {wasUdhar ? 'This bill was on udhar, so the refund comes off their Khata.' : 'Refund by'}
      </Text>
      {!wasUdhar && <Tabs options={modes} value={refundMode} onChange={setRefundMode} />}

      <Button
        title={hasChosen ? `Save Return and Refund ${refund}` : 'Save Return'}
        disabled={!hasChosen}
        onPress={save}
        style={s.mt16}
      />
    </Modal>
  );
};
