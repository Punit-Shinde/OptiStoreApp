import { View, TouchableOpacity } from 'react-native';
import { cashRegisterStyles as styles } from '../../../styles/screens/cashRegister';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { Text } from '../../../components/ui/Text';
import { useAppStore } from '../../../lib/store';
import { tourRef } from '../../../lib/tourTargets';
import { useStyles } from '../../../styles/useStyles';
import type { CashEntries } from '../hooks/useCashEntries';

interface CashActionsProps {
  cashEntries: CashEntries;
}

/** Cash in and cash out */
export function CashActions({ cashEntries }: CashActionsProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const { setCashInModalVisible, setCashOutModalVisible } = cashEntries;

  return (
    <View style={styles.actionRow}>
      <TouchableOpacity
        ref={tourRef('cash.in')}
        style={[styles.actionBtn, s.fillCard]}
        activeOpacity={0.7}
        onPress={() => setCashInModalVisible(true)}
        accessibilityRole="button"
      >
        <View style={styles.actionBtnHeader}>
          <View style={[styles.actionDot, s.fillSuccess]} />
          <IconifyIcon name="lucide:arrow-down-circle" size={18} color={colors.text} />
        </View>
        <Text style={[styles.actionBtnText, s.text]}>Cash In</Text>
        <Text style={[styles.actionBtnSub, s.textMuted]}>Add cash</Text>
      </TouchableOpacity>

      <TouchableOpacity
        ref={tourRef('cash.out')}
        style={[styles.actionBtn, s.fillCard]}
        activeOpacity={0.7}
        onPress={() => setCashOutModalVisible(true)}
        accessibilityRole="button"
      >
        <View style={styles.actionBtnHeader}>
          <View style={[styles.actionDot, s.fillDanger]} />
          <IconifyIcon name="lucide:arrow-up-circle" size={18} color={colors.text} />
        </View>
        <Text style={[styles.actionBtnText, s.text]}>Cash Out</Text>
        <Text style={[styles.actionBtnSub, s.textMuted]}>Take out cash</Text>
      </TouchableOpacity>
    </View>
  );
}
