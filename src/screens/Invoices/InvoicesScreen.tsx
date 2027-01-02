import { View } from 'react-native';
import { invoicesStyles as styles } from '../../styles/screens/invoices';
import { LongList } from '../../components/ui/LongList';
import { HeroCard } from '../../components/ui/HeroCard';
import { EmptyState } from '../../components/ui/EmptyState';
import { ReturnItemsModal } from '../../components/ReturnItemsModal';
import { useAppStore } from '../../lib/store';
import { tourScrollRef } from '../../lib/tourTargets';
import { useStyles } from '../../styles/useStyles';
import { BillCard } from './components/BillCard';
import { BillSummary } from './components/BillSummary';
import { BillFilters } from './components/BillFilters';
import { BillDetailsModal } from './components/BillDetailsModal';
import { useBillList } from './hooks/useBillList';
import { useBillActions } from './hooks/useBillActions';
import type { InvoicesScreenProps } from './types';

export function InvoicesScreen({ tabs, onNewBill, openBillId, onBillOpened }: InvoicesScreenProps) {
  const { t, invoices } = useAppStore('t', 'invoices');
  const { s } = useStyles();

  const billList = useBillList();
  const billActions = useBillActions({ openBillId, onBillOpened });
  const { filteredInvoices, searchQuery } = billList;
  const { returningBill, setReturningBill } = billActions;

  return (
    <View style={[styles.container, s.fillCanvas]}>
      <LongList
        // The Past Bills tab is on this page too
        scrollRef={tourScrollRef('billing.scroll')}
        items={filteredInvoices}
        keyOf={(inv) => inv.id}
        renderItem={(inv) => <BillCard bill={inv} billActions={billActions} />}
        contentStyle={styles.listContent}
        itemStyle={styles.listItem}
        header={
          <View>
            <View style={styles.heroWrap}>
              <HeroCard picture="invoices" title={t.hero.bills} subtitle={t.hero.billsNote}>
                {tabs}
              </HeroCard>
            </View>
            {/* 1. Quick Stats Summary Strip (2-up for scannability) */}
            <BillSummary billList={billList} />
          </View>
        }
        sticky={<BillFilters billList={billList} />}
        empty={
          <View style={styles.listItem}>
            <EmptyState
              icon="lucide:receipt"
              illustration="invoices"
              title={searchQuery || invoices.length ? 'No Bills Found' : 'No Bills Yet'}
              description={
                searchQuery
                  ? 'Try another bill number or name.'
                  : invoices.length
                    ? 'No bills in this list. Choose All Bills to see the rest.'
                    : 'Your bills will show here.'
              }
              actionLabel={searchQuery ? undefined : '+ New Bill'}
              onAction={searchQuery ? undefined : onNewBill}
            />
          </View>
        }
      />

      {/* 4. Tax Invoice Details & Action Inspector Modal */}
      <BillDetailsModal billActions={billActions} />

      <ReturnItemsModal bill={returningBill} onClose={() => setReturningBill(null)} />
    </View>
  );
}
