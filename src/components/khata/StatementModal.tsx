import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { getDatabase } from '../../lib/db';
import { getContactLedgerEntries, type LedgerEntryItem } from '../../lib/khataEngine';
import { statementStyles as styles } from '../../styles/screens/statement';
import { useStyles } from '../../styles/useStyles';
import { Badge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import { LoadArea, type LoadState } from '../ui/LoadArea';
import { Modal } from '../ui/Modal';
import { Skeleton } from '../ui/Skeleton';
import { Text } from '../ui/Text';

const KINDS = {
  customer: {
    /** The entry that makes the amount due go up */
    dueEntry: 'DEBIT',
    dueNote: 'Udhar bill',
    paidNote: 'Payment Received',
    dueBadge: 'UDHAR',
    tone: 'danger',
    empty: 'Udhar and payments received will show here.',
  },
  supplier: {
    dueEntry: 'CREDIT',
    dueNote: 'Supplier bill',
    paidNote: 'Payment made',
    dueBadge: 'TO PAY',
    tone: 'warning',
    empty: 'Bills and payments for this supplier will show here.',
  },
} as const;

interface Props {
  visible: boolean;
  /** Kept while the sheet closes, so its title does not go blank */
  contact: { id: string; name: string } | null;
  kind: keyof typeof KINDS;
  onClose: () => void;
}

/** Every khata entry of one customer or supplier, newest first. */
export const StatementModal: React.FC<Props> = ({ visible, contact, kind, onClose }) => {
  const { s } = useStyles();
  const [entries, setEntries] = useState<LedgerEntryItem[]>([]);
  const [load, setLoad] = useState<LoadState>('loading');
  /** Only the newest request may fill the sheet */
  const request = useRef(0);
  const words = KINDS[kind];
  const contactId = contact?.id;

  const read = useCallback(async () => {
    if (!contactId) return;
    const mine = ++request.current;
    setEntries([]);
    setLoad('loading');
    try {
      const rows = await getContactLedgerEntries(await getDatabase(), contactId);
      if (mine !== request.current) return;
      setEntries(rows);
      setLoad('ready');
    } catch (err) {
      console.warn('[StatementModal] Could not load the statement:', err);
      if (mine === request.current) setLoad('failed');
    }
  }, [contactId]);

  useEffect(() => {
    if (visible) read();
  }, [visible, read]);

  const renderEntry = (entry: LedgerEntryItem) => {
    const isDue = entry.entry_type === words.dueEntry;
    return (
      <View style={[styles.row, s.fillElevated, s.line]}>
        <View style={s.fill}>
          <Text style={[styles.date, s.textMuted]}>
            {new Date(entry.created_at).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
          <Text style={[styles.notes, s.text]}>{entry.notes || (isDue ? words.dueNote : words.paidNote)}</Text>
        </View>
        <View style={s.alignEnd}>
          <Text
            style={[styles.amount, !isDue ? s.textSuccess : words.tone === 'danger' ? s.textDanger : s.textWarning]}
          >
            {isDue ? '+' : '-'}₹{(entry.amount / 100).toFixed(2)}
          </Text>
          <Badge label={isDue ? words.dueBadge : 'PAID'} variant={isDue ? words.tone : 'success'} />
        </View>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      title={`Statement: ${contact?.name || ''}`}
      onClose={onClose}
      list={{ items: entries, keyOf: (entry) => entry.id, renderItem: renderEntry }}
    >
      {entries.length === 0 ? (
        <LoadArea state={load} skeleton={<Skeleton cards={3} />} onRetry={read}>
          <EmptyState icon="lucide:file-text" title="No entries yet" description={words.empty} />
        </LoadArea>
      ) : null}
    </Modal>
  );
};
