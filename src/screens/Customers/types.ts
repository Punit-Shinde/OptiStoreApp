import type { ReactNode } from 'react';

export interface CustomersScreenProps {
  /** Card shown above the list */
  hero?: ReactNode;
  onKhataUpdated?: () => void;
}
