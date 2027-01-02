import { Card } from '../../../components/ui/Card';
import { cashRegisterStyles as styles } from '../../../styles/screens/cashRegister';
import { View } from 'react-native';
import { Text } from '../../../components/ui/Text';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { formatPaise } from '../../../lib/utils';
import { useAppStore } from '../../../lib/store';
import { useStyles } from '../../../styles/useStyles';
import type { CashShift } from '../hooks/useCashShift';

interface CashPositionProps {
  cashShift: CashShift;
}

/** What the drawer should hold now, and how it adds up */
export function CashPosition({ cashShift }: CashPositionProps) {
  const { colors, t } = useAppStore('colors', 't');
  const { s } = useStyles();
  const { activeShift, openingPaise, cashSalesPaise, totalInPaise, totalOutPaise, expectedCashPaise } = cashShift;

  if (!activeShift) return null;

  return (
    <Card style={[styles.cashCard, s.fillCard]}>
      <View style={styles.cardHeaderRow}>
        <Text style={[styles.cashCardTitle, s.textMuted]}>CASH IN DRAWER NOW</Text>
        <Text style={[styles.cardHeaderTime, s.textFaint]}>
          Since {new Date(activeShift.opened_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>

      <View style={s.metricRowClean}>
        <View style={s.metricRowLeft}>
          <View style={s.iconCircleSm}>
            <IconifyIcon name="lucide:wallet" size={15} color={colors.textSecondary} />
          </View>
          <Text style={s.metricRowLabel}>Starting cash</Text>
        </View>
        <Text style={s.metricRowVal}>{formatPaise(openingPaise)}</Text>
      </View>
      <View style={s.metricRowClean}>
        <View style={s.metricRowLeft}>
          <View style={[s.iconCircleSm, s.softSuccess]}>
            <IconifyIcon name="lucide:shopping-bag" size={15} color={colors.success} />
          </View>
          <Text style={s.metricRowLabel}>Cash sales, less refunds</Text>
        </View>
        <Text style={[s.metricRowVal, cashSalesPaise < 0 ? s.textDanger : s.textSuccess]}>
          {cashSalesPaise < 0 ? '-' : '+'}
          {formatPaise(Math.abs(cashSalesPaise))}
        </Text>
      </View>
      <View style={s.metricRowClean}>
        <View style={s.metricRowLeft}>
          <View style={[s.iconCircleSm, s.softSuccess]}>
            <IconifyIcon name="lucide:arrow-down-left" size={15} color={colors.success} />
          </View>
          <Text style={s.metricRowLabel}>Cash added</Text>
        </View>
        <Text style={[s.metricRowVal, s.textSuccess]}>+{formatPaise(totalInPaise)}</Text>
      </View>
      <View style={s.metricRowClean}>
        <View style={s.metricRowLeft}>
          <View style={[s.iconCircleSm, s.softDanger]}>
            <IconifyIcon name="lucide:arrow-up-right" size={15} color={colors.danger} />
          </View>
          <Text style={s.metricRowLabel}>Cash taken out</Text>
        </View>
        <Text style={[s.metricRowVal, s.textMuted]}>-{formatPaise(totalOutPaise)}</Text>
      </View>
      <View style={[styles.cashDivider, s.fillBorder]} />
      <View style={s.metricRowClean}>
        <Text style={s.metricRowLabelStrong}>{t.register.expectedCash}</Text>
        <Text style={[styles.cashVal, s.text, s.weight800, s.size20]}>{formatPaise(expectedCashPaise)}</Text>
      </View>
    </Card>
  );
}
