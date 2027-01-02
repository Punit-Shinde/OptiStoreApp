import { createStore } from 'zustand/vanilla';
import type { InvoiceItem, SalesChannel } from './store';

export interface BillDraft {
  cart: InvoiceItem[];
  customerId: string | null;
  channel: SalesChannel | null;
  discountAmount: string;
  showDiscount: boolean;
}

const EMPTY: BillDraft = { cart: [], customerId: null, channel: null, discountAmount: '0', showDiscount: false };

/** The bill being made. Kept here because the counter is unmounted when another tab opens, such as Register. */
const draft = createStore<BillDraft>(() => EMPTY);

export const getBillDraft = (): BillDraft => draft.getState();
export const saveBillDraft = (next: BillDraft): void => draft.setState(next, true);
export const clearBillDraft = (): void => draft.setState(EMPTY, true);
