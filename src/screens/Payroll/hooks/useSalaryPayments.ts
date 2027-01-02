import { getOpenShiftId } from '../../../lib/counterData';
import { customAlert as Alert } from '../../../lib/customAlert';
import { type StaffWithAttendance, type SalaryPaymentMode, recordSalaryPayment } from '../../../lib/staffData';
import { useAppStore } from '../../../lib/store';
import { useFieldErrors } from '../../../lib/useFieldErrors';
import { parseAmount } from '../../../lib/utils';
import type { StaffRoster } from './useStaffRoster';
import { typed, useFields } from '../../../stores/useFields';

/** Salary advances and settlements. Cash needs an open register shift. */
export function useSalaryPayments(staffRoster: StaffRoster) {
  const { featureFlags } = useAppStore('featureFlags');
  const { loadStaffData, monthName, selectedDate } = staffRoster;
  // Payments count for the month on screen, so last month's salary paid today does not reduce this month's
  const month = selectedDate.slice(0, 7);

  const [
    {
      selectedStaff,
      advanceModalVisible,
      settleModalVisible,
      advanceAmountInput,
      advanceReason,
      deductFromTill,
      settleAmountInput,
      settlePaymentMode,
    },
    {
      selectedStaff: setSelectedStaff,
      advanceModalVisible: setAdvanceModalVisible,
      settleModalVisible: setSettleModalVisible,
      advanceAmountInput: setAdvanceAmountInput,
      advanceReason: setAdvanceReason,
      deductFromTill: setDeductFromTill,
      settleAmountInput: setSettleAmountInput,
      settlePaymentMode: setSettlePaymentMode,
    },
  ] = useFields(() => ({
    selectedStaff: typed<StaffWithAttendance | null>(null),
    advanceModalVisible: false,
    settleModalVisible: false,
    // Advance Form State
    advanceAmountInput: '',
    advanceReason: '',
    deductFromTill: true,
    // Settlement Form State
    settleAmountInput: '',
    settlePaymentMode: typed<SalaryPaymentMode>('CASH'),
  }));

  const { fail: failPayment, field: paymentField } = useFieldErrors(advanceModalVisible, settleModalVisible);

  // Disburse Salary Advance with Cash Till Guard
  const handleOpenAdvanceModal = (member: StaffWithAttendance) => {
    setSelectedStaff(member);
    setAdvanceAmountInput('');
    setAdvanceReason('');
    setDeductFromTill(true);
    setAdvanceModalVisible(true);
  };

  const handleDisburseAdvance = async () => {
    if (!selectedStaff) return;
    const advanceRupees = parseAmount(advanceAmountInput);
    if (advanceRupees <= 0) {
      return failPayment('advance', 'Enter an amount above 0.');
    }

    try {
      let activeShiftId: string | null = null;

      // Cash Drawer Shift Guard
      if (deductFromTill && featureFlags.enableCashRegister) {
        activeShiftId = await getOpenShiftId();
        if (!activeShiftId) {
          Alert.alert('Cash Drawer Not Open', 'Open the cash drawer first, or turn off "Pay it from the cash drawer".');
          return;
        }
      }

      const payoutTag = deductFromTill ? '[Cash]' : '[Bank]';
      await recordSalaryPayment({
        staffId: selectedStaff.id,
        amountPaise: Math.round(advanceRupees * 100),
        notes: `Salary Advance to ${selectedStaff.name} ${payoutTag}${advanceReason ? ` - ${advanceReason}` : ''}`,
        mode: deductFromTill ? 'CASH' : 'BANK',
        month,
        shiftId: activeShiftId,
      });

      setAdvanceModalVisible(false);
      setAdvanceAmountInput('');
      setAdvanceReason('');
      await loadStaffData();
      Alert.alert(
        'Advance Saved',
        `₹${advanceRupees.toFixed(2)} advance paid to ${selectedStaff.name}.${
          deductFromTill ? ' (Taken from the cash drawer)' : ' (Paid by bank)'
        }`,
      );
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not save the advance.');
    }
  };

  // Settle Salary Workflow
  const handleOpenSettleModal = (member: StaffWithAttendance) => {
    setSelectedStaff(member);
    const netRupees = Math.max(0, member.netPayablePaise / 100);
    setSettleAmountInput(netRupees.toFixed(2));
    setSettlePaymentMode('CASH');
    setSettleModalVisible(true);
  };

  const handleDisburseSettlement = async () => {
    if (!selectedStaff) return;
    const settleRupees = parseAmount(settleAmountInput);
    if (settleRupees <= 0) {
      return failPayment('settle', 'Enter an amount above 0.');
    }

    try {
      let activeShiftId: string | null = null;

      // Cash Drawer Shift Guard
      if (settlePaymentMode === 'CASH' && featureFlags.enableCashRegister) {
        activeShiftId = await getOpenShiftId();
        if (!activeShiftId) {
          Alert.alert('Cash Drawer Not Open', 'Open the cash drawer before you pay in cash, or choose Bank or UPI.');
          return;
        }
      }

      const payoutTag = settlePaymentMode === 'CASH' ? '[Cash]' : `[${settlePaymentMode}]`;
      await recordSalaryPayment({
        staffId: selectedStaff.id,
        amountPaise: Math.round(settleRupees * 100),
        notes: `Salary paid to ${selectedStaff.name} - ${monthName} ${payoutTag}`,
        mode: settlePaymentMode,
        month,
        shiftId: activeShiftId,
      });

      setSettleModalVisible(false);
      setSettleAmountInput('');
      await loadStaffData();
      Alert.alert('Salary Paid', `₹${settleRupees.toFixed(2)} paid to ${selectedStaff.name} for ${monthName}.`);
    } catch (err: any) {
      Alert.alert('Something Went Wrong', err?.message || 'Could not save the salary payment.');
    }
  };

  return {
    selectedStaff,
    advanceModalVisible,
    setAdvanceModalVisible,
    settleModalVisible,
    setSettleModalVisible,
    advanceAmountInput,
    setAdvanceAmountInput,
    advanceReason,
    setAdvanceReason,
    deductFromTill,
    setDeductFromTill,
    settleAmountInput,
    setSettleAmountInput,
    settlePaymentMode,
    setSettlePaymentMode,
    paymentField,
    handleOpenAdvanceModal,
    handleDisburseAdvance,
    handleOpenSettleModal,
    handleDisburseSettlement,
  };
}

export type SalaryPayments = ReturnType<typeof useSalaryPayments>;
