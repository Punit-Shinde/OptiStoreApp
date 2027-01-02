import type { Invoice } from '../../lib/store';

/** Paid for, even if some items came back later */
export const isSettled = (inv: Invoice) => inv.status === 'Paid' || inv.status === 'Partially Returned';
