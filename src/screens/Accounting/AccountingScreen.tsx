import { ScrollView } from 'react-native';
import { accountingStyles as styles } from '../../styles/screens/accounting';
import { HeroCard } from '../../components/ui/HeroCard';
import { Button } from '../../components/ui/Button';
import { Tabs } from '../../components/ui/Tabs';
import { LoadArea } from '../../components/ui/LoadArea';
import { Skeleton } from '../../components/ui/Skeleton';
import { IconifyIcon } from '../../components/ui/IconifyIcon';
import { useAppStore } from '../../lib/store';
import { tourRef, tourScrollRef } from '../../lib/tourTargets';
import { useStyles } from '../../styles/useStyles';
import { ProfitSection } from './components/ProfitSection';
import { GstSection } from './components/GstSection';
import { ExpenseList } from './components/ExpenseList';
import { ExpenseFormModal } from './components/ExpenseFormModal';
import { useAccounts } from './hooks/useAccounts';
import { useAccountsSummary } from './hooks/useAccountsSummary';
import { useExpenseForm } from './hooks/useExpenseForm';
import { typed, useFields } from '../../stores/useFields';

type AccountingSection = 'pnl' | 'gst' | 'expenses';

export function AccountingScreen() {
  const { t, colors } = useAppStore('t', 'colors');
  const { s } = useStyles();

  const accounts = useAccounts();
  const summary = useAccountsSummary(accounts);
  const expenseForm = useExpenseForm(accounts);
  const { setExpenseModalVisible } = expenseForm;
  const { fyLabel, selectedPeriod, setSelectedPeriod, expenseCount, status, loadFinancialData } = accounts;
  const { isLoading, handleShareSummary } = summary;

  const [{ activeSection }, { activeSection: setActiveSection }] = useFields(() => ({
    activeSection: typed<AccountingSection>('pnl'),
  }));

  return (
    <ScrollView
      ref={tourScrollRef('accounts.scroll')}
      style={[styles.container, s.fillCanvas]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <HeroCard
        picture="accounts"
        title={t.navigation.accounts}
        subtitle={t.hero.accounts}
        action={
          <Button
            ref={tourRef('accounts.expense')}
            title="+ Expense"
            variant="primary"
            size="sm"
            onPress={() => setExpenseModalVisible(true)}
          />
        }
      >
        <Tabs
          ref={tourRef('accounts.period')}
          options={[
            { value: 'today', label: 'Today' },
            { value: 'mtd', label: 'This Month' },
            { value: 'ytd', label: fyLabel },
            { value: 'all', label: 'All Time' },
          ]}
          value={selectedPeriod}
          onChange={setSelectedPeriod}
        />

        <Tabs
          ref={tourRef('accounts.sections')}
          options={[
            { value: 'pnl', label: 'Profit', icon: 'lucide:trending-up' },
            { value: 'gst', label: 'GST', icon: 'lucide:receipt' },
            {
              value: 'expenses',
              label: 'Expenses',
              icon: 'lucide:file-text',
              badge: expenseCount ? String(expenseCount) : undefined,
            },
          ]}
          value={activeSection}
          onChange={setActiveSection}
        />
      </HeroCard>

      <LoadArea
        state={status}
        skeleton={<Skeleton cards={2} chart={activeSection !== 'expenses'} />}
        onRetry={loadFinancialData}
        style={s.gap14}
      >
        {activeSection === 'pnl' && <ProfitSection accounts={accounts} summary={summary} />}

        {activeSection === 'gst' && <GstSection summary={summary} accounts={accounts} />}

        {activeSection === 'expenses' && <ExpenseList accounts={accounts} />}
      </LoadArea>

      {/* Log Expense Modal */}
      <ExpenseFormModal expenseForm={expenseForm} />

      <Button
        ref={tourRef('accounts.share')}
        title="Share with CA or Partner"
        icon={<IconifyIcon name="lucide:arrow-up-right" size={16} color={colors.text} />}
        variant="outline"
        disabled={isLoading}
        onPress={handleShareSummary}
      />
    </ScrollView>
  );
}
