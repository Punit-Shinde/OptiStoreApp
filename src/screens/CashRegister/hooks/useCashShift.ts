import { useStore } from 'zustand';
import { getDatabase } from '../../../lib/db';
import { sessionResource } from '../../../stores/resource';
import { useRead } from '../../../stores/useResource';
import { type Drawer, NO_DRAWER, readDrawer } from '../readDrawer';

const drawer = sessionResource<Drawer>();
const loadActiveShift = () => drawer.run(async () => readDrawer(await getDatabase()));

/** The open drawer, its cash sales and every movement since it was opened */
export function useCashShift() {
  const { status, data } = useStore(drawer);
  const { activeShift, movements, cashSalesPaise } = data ?? NO_DRAWER;
  useRead(loadActiveShift);

  // Calculations
  const openingPaise = activeShift?.opening_float || 0;
  const totalInPaise = movements.filter((m) => m.type === 'in').reduce((sum, m) => sum + m.amountPaise, 0);
  const totalOutPaise = movements.filter((m) => m.type === 'out').reduce((sum, m) => sum + m.amountPaise, 0);
  const expectedCashPaise = openingPaise + cashSalesPaise + totalInPaise - totalOutPaise;

  return {
    loadActiveShift,
    expectedCashPaise,
    activeShift,
    openingPaise,
    cashSalesPaise,
    totalInPaise,
    totalOutPaise,
    movements,
    status,
  };
}

export type CashShift = ReturnType<typeof useCashShift>;
