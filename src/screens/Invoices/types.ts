import type { ReactNode } from 'react';

export interface InvoicesScreenProps {
  /** Counter / invoices switch, shown in the top card */
  tabs?: ReactNode;
  onNewBill?: () => void;
  /** A bill to open as soon as the page shows */
  openBillId?: string | null;
  onBillOpened?: () => void;
}
