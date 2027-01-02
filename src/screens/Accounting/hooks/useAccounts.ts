import { useCallback } from 'react';
import { useStore } from 'zustand';
import { customAlert as Alert } from '../../../lib/customAlert';
import { getDatabase } from '../../../lib/db';
import { EXPENSES_PAGE, loadExpenses } from '../../../lib/expenses';
import { typed, useFields } from '../../../stores/useFields';
import { useOwnResource, useRead } from '../../../stores/useResource';
import {
  type AccountsData,
  getPeriodStartTimestamp,
  NO_ACCOUNTS,
  type PeriodOption,
  readAccounts,
} from '../readAccounts';

/** Sales, costs, GST and expenses for the chosen period, read from the phone */
export function useAccounts() {
  const [{ selectedPeriod }, { selectedPeriod: setSelectedPeriod }] = useFields(() => ({
    selectedPeriod: typed<PeriodOption>('mtd'),
  }));
  const accounts = useOwnResource<AccountsData>();
  const { status, data } = useStore(accounts);
  const shown = data ?? NO_ACCOUNTS;

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const fyStartYear = currentMonth >= 3 ? currentYear : currentYear - 1;
  const fyLabel = `FY ${String(fyStartYear).slice(-2)}-${String(fyStartYear + 1).slice(-2)}`;

  const loadFinancialData = useCallback(
    () => accounts.run(async () => readAccounts(await getDatabase(), selectedPeriod)),
    [accounts, selectedPeriod],
  );
  useRead(loadFinancialData);

  const showMoreExpenses = async () => {
    try {
      const expenses = await loadExpenses(
        await getDatabase(),
        getPeriodStartTimestamp(selectedPeriod),
        shown.expenseList.length + EXPENSES_PAGE,
      );
      // Another period was chosen, or the list was read again, while this was on its way
      if (!data || accounts.getState().data !== data || accounts.getState().status !== status) return;
      accounts.publish({ ...data, expenseList: expenses.rows, expenseCount: expenses.total });
    } catch (err) {
      console.warn('[AccountingScreen] Could not load more expenses:', err);
      Alert.alert('Could not load this', 'Please try again.');
    }
  };

  return { ...shown, status, fyLabel, selectedPeriod, setSelectedPeriod, loadFinancialData, showMoreExpenses };
}

export type Accounts = ReturnType<typeof useAccounts>;
