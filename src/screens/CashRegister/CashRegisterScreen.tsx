import { ScrollView, TouchableOpacity } from 'react-native';
import { cashRegisterStyles as styles } from '../../styles/screens/cashRegister';
import { HeroCard } from '../../components/ui/HeroCard';
import { Bone, Skeleton } from '../../components/ui/Skeleton';
import { Badge } from '../../components/ui/Badge';
import { LoadArea } from '../../components/ui/LoadArea';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { IconifyIcon } from '../../components/ui/IconifyIcon';
import { Text } from '../../components/ui/Text';
import { useAppStore } from '../../lib/store';
import { tourRef, tourScrollRef } from '../../lib/tourTargets';
import { useStyles } from '../../styles/useStyles';
import { CashPosition } from './components/CashPosition';
import { CashActions } from './components/CashActions';
import { CashMovements } from './components/CashMovements';
import { OpenDrawerModal } from './components/OpenDrawerModal';
import { CashInModal } from './components/CashInModal';
import { CashOutModal } from './components/CashOutModal';
import { CountCashModal } from './components/CountCashModal';
import { useCashShift } from './hooks/useCashShift';
import { useCashEntries } from './hooks/useCashEntries';
import { useCashCount } from './hooks/useCashCount';
import { isFailed, isFirstLoad } from '../../stores/resource';

export function CashRegisterScreen() {
  const { t, colors } = useAppStore('t', 'colors');
  const { s } = useStyles();

  const cashShift = useCashShift();
  const cashEntries = useCashEntries(cashShift);
  const cashCount = useCashCount(cashShift);
  const { status, activeShift, loadActiveShift } = cashShift;
  const { setOpenShiftModalVisible } = cashEntries;
  const { setReconcileModalVisible } = cashCount;

  return (
    <ScrollView
      ref={tourScrollRef('cash.scroll')}
      style={[styles.container, s.fillCanvas]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Module Title Header */}
      <HeroCard
        picture="register"
        title={t.navigation.register}
        subtitle={t.hero.register}
        badge={
          isFirstLoad(status) ? (
            <Bone />
          ) : isFailed(status) ? null : (
            <Badge
              label={activeShift ? t.register.shiftActive : t.register.noShift}
              variant={activeShift ? 'success' : 'neutral'}
            />
          )
        }
      />

      <LoadArea state={status} skeleton={<Skeleton cards={3} />} onRetry={loadActiveShift} style={s.gap16}>
        {!activeShift ? (
          <Card style={[styles.noShiftCard, s.fillCard]}>
            <EmptyState
              icon="lucide:lock"
              illustration="register"
              title="Cash drawer is not open"
              description="Open it and enter the cash you start with. Then you can take cash and pay from it."
              actionLabel={t.register.openShiftBtn}
              actionRef={tourRef('cash.open')}
              onAction={() => setOpenShiftModalVisible(true)}
            />
          </Card>
        ) : (
          <>
            {/* CURRENT CASH POSITION CARD - Icon-anchored, clean rows */}
            <CashPosition cashShift={cashShift} />

            {/* QUICK ACTION BUTTONS - Monochromatic Elevated Cards */}
            <CashActions cashEntries={cashEntries} />

            {/* Kept on its own row so it is not tapped by mistake while logging cash */}
            <TouchableOpacity
              ref={tourRef('cash.count')}
              style={[styles.closeShiftBtn, s.lineStrong]}
              activeOpacity={0.7}
              onPress={() => setReconcileModalVisible(true)}
              accessibilityRole="button"
            >
              <IconifyIcon name="lucide:check-square" size={18} color={colors.text} />
              <Text style={[styles.actionBtnText, s.text]}>{t.register.reconcileBtn}</Text>
            </TouchableOpacity>

            {/* CASH MOVEMENTS LOG (latest 5 by default) */}
            <CashMovements cashShift={cashShift} />
          </>
        )}
      </LoadArea>

      {/* Start Shift Modal */}
      <OpenDrawerModal cashEntries={cashEntries} />

      {/* Cash In Modal */}
      <CashInModal cashEntries={cashEntries} />

      {/* Cash Out Modal */}
      <CashOutModal cashEntries={cashEntries} />

      {/* Interactive Indian Currency Denomination Sheet Modal */}
      <CountCashModal cashCount={cashCount} cashShift={cashShift} />
    </ScrollView>
  );
}
