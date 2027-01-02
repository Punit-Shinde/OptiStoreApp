import { getDatabase } from '../lib/db';
import { getContactBalances } from '../lib/khataEngine';
import { sessionResource } from './resource';

function dues(type: 'CUSTOMER' | 'SUPPLIER') {
  const store = sessionResource<ReadonlyMap<string, number>>();
  /** True when the newest dues are on the screen */
  const reload = () =>
    store.run(async () => {
      const balances = await getContactBalances(await getDatabase(), type);
      return new Map(balances.map((b) => [b.id, b.calculatedBalance]));
    });
  return { store, reload };
}

/** What each customer owes, in paise, by customer id */
export const customerDues = dues('CUSTOMER');
/** What is to be paid to each supplier, in paise, by supplier id */
export const supplierDues = dues('SUPPLIER');
export const NO_DUES: ReadonlyMap<string, number> = new Map();
