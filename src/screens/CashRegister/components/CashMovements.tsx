import { Card } from '../../../components/ui/Card';
import { cashRegisterStyles as styles } from '../../../styles/screens/cashRegister';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '../../../components/ui/Text';
import { Badge } from '../../../components/ui/Badge';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { formatPaise } from '../../../lib/utils';
import { HIT_SLOP } from '../../../styles/global';
import { useAppStore } from '../../../lib/store';
import { useStyles } from '../../../styles/useStyles';
import type { CashShift } from '../hooks/useCashShift';
import { useFields } from '../../../stores/useFields';

interface CashMovementsProps {
  cashShift: CashShift;
}

/** Cash that came in or went out, the latest first */
export function CashMovements({ cashShift }: CashMovementsProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const { movements } = cashShift;

  const [{ showAllMovements }, { showAllMovements: setShowAllMovements }] = useFields(() => ({
    showAllMovements: false,
  }));

  return (
    <Card style={[styles.txnsCard, s.fillCard]}>
      <View style={styles.txnsHeader}>
        <Text style={[styles.txnsTitle, s.text]}>Cash in and out today</Text>
        <Badge label={`${movements.length} entries`} variant="neutral" />
      </View>

      {movements.length === 0 ? (
        <Text style={[styles.emptyText, s.textMuted]}>No cash has come in or gone out yet.</Text>
      ) : (
        <>
          {(showAllMovements ? movements : movements.slice(0, 5)).map((txn) => (
            <View key={txn.id} style={[styles.txnRow, s.lineBottom]}>
              <View style={[styles.typeIconWrap, s.fillElevated]}>
                <IconifyIcon
                  name={txn.type === 'in' ? 'lucide:arrow-down-left' : 'lucide:arrow-up-right'}
                  size={16}
                  color={txn.type === 'in' ? colors.success : colors.danger}
                />
              </View>

              <View style={[s.fill, s.ml10]}>
                <Text style={[styles.txnCategory, s.text]}>{txn.category}</Text>
                <Text style={[styles.txnDesc, s.textMuted]} numberOfLines={1}>
                  {txn.notes}
                </Text>
              </View>

              <View style={s.alignEnd}>
                <Text style={[styles.txnAmount, s.text]}>
                  {txn.type === 'in' ? '+' : '-'}
                  {formatPaise(txn.amountPaise)}
                </Text>
                <Text style={[styles.txnTime, s.textFaint]}>
                  {new Date(txn.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
            </View>
          ))}
          {movements.length > 5 && (
            <TouchableOpacity
              style={s.detailsToggle}
              hitSlop={HIT_SLOP}
              onPress={() => setShowAllMovements((v) => !v)}
              accessibilityState={{ expanded: showAllMovements }}
              accessibilityRole="button"
            >
              <Text style={s.detailsToggleText}>
                {showAllMovements ? 'Show latest 5' : `Show all ${movements.length}`}
              </Text>
              <IconifyIcon
                name={showAllMovements ? 'lucide:chevron-up' : 'lucide:chevron-down'}
                size={14}
                color={colors.primary}
              />
            </TouchableOpacity>
          )}
        </>
      )}
    </Card>
  );
}
