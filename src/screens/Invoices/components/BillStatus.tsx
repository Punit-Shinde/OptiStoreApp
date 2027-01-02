import { Badge } from '../../../components/ui/Badge';
import type { Invoice } from '../../../lib/store';

/** Paid, not paid, on udhar or returned */
export function BillStatus({ bill }: { bill: Invoice }) {
  const { status, khataAmount } = bill;
  if (status === 'Paid' && khataAmount) return <Badge label="UDHAR" variant="warning" />;
  switch (status) {
    case 'Paid':
      return <Badge label="PAID" variant="success" />;
    case 'Pending':
      return <Badge label="NOT PAID" variant="warning" />;
    case 'Cancelled':
    case 'Returned':
      return <Badge label={status.toUpperCase()} variant="danger" />;
    case 'Partially Returned':
      return <Badge label="PART RETURNED" variant="neutral" />;
    default:
      return <Badge label={status} variant="neutral" />;
  }
}
