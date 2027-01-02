import { rupees } from './shareSummary';

/** Sales of items that had no cost price, in paise. Needs `ti` for the bill lines. Returns are left out. */
export const NO_COST_SALES =
  'COALESCE(SUM(CASE WHEN ti.unit_cost_snapshot = 0 AND ti.quantity > 0 THEN ti.taxable_amount END), 0)';

/** Said next to every profit that is too high because of them. Empty when there are none. */
export const noCostNote = (paise: number) =>
  paise > 0
    ? `${rupees(paise)} of sales had no cost price, so the real profit is lower. Add the cost price in Stock.`
    : '';
