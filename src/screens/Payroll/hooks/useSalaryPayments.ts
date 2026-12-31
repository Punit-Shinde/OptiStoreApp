import { useState } from 'react';
import { getOpenShiftId } from '../../../lib/counterData';
import { customAlert as Alert } from '../../../lib/customAlert';
import { type StaffWithAttendance, type SalaryPaymentMode, recordSalaryPayment } from '../../../lib/staffData';
import { useAppStore } from '../../../lib/store';
import { useFieldErrors } from '../../../lib/useFieldErrors';
import { parseAmount } from '../../../lib/utils';
import type { StaffRoster } from './useStaffRoster';

/** Salary advances and settlements. Cash needs an open register shift. */
export function useSalaryPayments(staffRoster: StaffRoster) {
  const { featureFlags } = useAppStore();
  const { loadStaffData, monthName, selectedDate } = staffRoster;
  // Payments count for the month on screen, so last month's salary paid today does not reduce this month's
  const month = selectedDate.slice(0, 7);

  const [selectedStaff, setSelectedStaff] = useState<StaffWithAttendance | null>(null);
  const [advanceModalVisible, setAdvanceModalVisible] = useState(false);
  const [settleModalVisible, setSettleModalVisible] = useState(false);

  // Advance Form State
  const [advanceAmountInput, setAdvanceAmountInput] = useState('');
  const [advanceReason, setAdvanceReason] = useState('');
  const [deductFromTill, setDeductFromTill] = useState(true);

  // Settlement Form State
  const [settleAmountInput, setSettleAmountInput] = useState('');
  const [settlePaymentMode, setSettlePaymentMode] = useState<SalaryPaymentMode>('CASH');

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
          Alert.alert(
            'Active Cash Shift Required',
            'You cannot pay a cash advance from the drawer without an open register shift. Open a cash shift with float or uncheck till deduction.',
          );
          return;
        }
      }

      const payoutTag = deductFromTill ? '[Cash Till Payout]' : '[Bank Transfer]';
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
        'Advance Recorded',
        `₹${advanceRupees.toFixed(2)} advance paid to ${selectedStaff.name}.${
          deductFromTill ? ' (Deducted from drawer till cash)' : ' (Logged via Bank Transfer)'
        }`,
      );
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to disburse advance.');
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
          Alert.alert(
            'Active Cash Shift Required',
            'Cannot disburse cash settlement without an open cash register shift. Please open a shift first or choose Bank/UPI.',
          );
          return;
        }
      }

      const payoutTag = settlePaymentMode === 'CASH' ? '[Cash Till Payout]' : `[${settlePaymentMode}]`;
      await recordSalaryPayment({
        staffId: selectedStaff.id,
        amountPaise: Math.round(settleRupees * 100),
        notes: `Salary Settlement for ${selectedStaff.name} - ${monthName} ${payoutTag}`,
        mode: settlePaymentMode,
        month,
        shiftId: activeShiftId,
      });

      setSettleModalVisible(false);
      setSettleAmountInput('');
      await loadStaffData();
      Alert.alert(
        'Salary Settled ✅',
        `₹${settleRupees.toFixed(2)} wage settlement disbursed to ${selectedStaff.name} for ${monthName}.`,
      );
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to settle salary.');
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
