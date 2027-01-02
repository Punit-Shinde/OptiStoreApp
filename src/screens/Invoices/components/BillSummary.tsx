import { View } from 'react-native';
import { invoicesStyles as styles } from '../../../styles/screens/invoices';
import { Card } from '../../../components/ui/Card';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { useStyles } from '../../../styles/useStyles';
import type { BillList } from '../hooks/useBillList';

interface BillSummaryProps {
  billList: BillList;
}

/** Total sales and what is not paid yet */
export function BillSummary({ billList }: BillSummaryProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const { totalRevenue, totalCount, paidCount, pendingAmount, pendingCount } = billList;

  return (
    <View style={styles.metricsRow}>
      <Card style={[styles.metricCard, s.fillSurface]}>
        <View style={[s.row, s.gap6]}>
          <IconifyIcon name="lucide:receipt" size={14} color={colors.primary} />
          <Text style={[styles.metricLabel, s.textMuted]}>TOTAL SALES</Text>
        </View>
        <Text style={[styles.metricVal, s.text]}>₹{Math.round(totalRevenue).toLocaleString('en-IN')}</Text>
        <Text style={[styles.metricSub, s.textSuccess]}>
          {totalCount} {totalCount === 1 ? 'bill' : 'bills'} • {paidCount} paid
        </Text>
      </Card>

      <Card style={[styles.metricCard, s.fillSurface]}>
        <View style={[s.row, s.gap6]}>
          <IconifyIcon name="lucide:clock" size={14} color={pendingAmount > 0 ? colors.danger : colors.textSecondary} />
          <Text style={[styles.metricLabel, s.textMuted]}>NOT PAID / UDHAR</Text>
        </View>
        <Text style={[styles.metricVal, pendingAmount > 0 ? s.textDanger : s.textMuted]}>
          ₹{Math.round(pendingAmount).toLocaleString('en-IN')}
        </Text>
        <Text style={[styles.metricSub, pendingCount > 0 ? s.textDanger : s.textMuted]}>
          {pendingCount} unpaid {pendingCount === 1 ? 'bill' : 'bills'}
        </Text>
      </Card>
    </View>
  );
}
