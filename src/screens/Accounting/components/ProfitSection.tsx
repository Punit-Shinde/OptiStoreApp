import { Card } from '../../../components/ui/Card';
import { accountingStyles as styles } from '../../../styles/screens/accounting';
import { View } from 'react-native';
import { Text } from '../../../components/ui/Text';
import { Notice } from '../../../components/ui/Notice';
import { Badge } from '../../../components/ui/Badge';
import { computed } from '../../../styles/global';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { noCostNote } from '../../../lib/missingCost';
import { formatPaise } from '../../../lib/utils';
import { SeriesChart } from '../../../components/ui/Charts';
import { useAppStore } from '../../../lib/store';
import { useStyles } from '../../../styles/useStyles';
import type { Accounts } from '../hooks/useAccounts';
import type { AccountsSummary } from '../hooks/useAccountsSummary';

interface ProfitSectionProps {
  accounts: Accounts;
  summary: AccountsSummary;
}

/** Profit and loss, and sales against costs by month */
export function ProfitSection({ accounts, summary }: ProfitSectionProps) {
  const { colors, t } = useAppStore('colors', 't');
  const { s } = useStyles();
  const {
    selectedPeriod,
    grossRevenuePaise,
    cogsPaise,
    noCostPaise,
    generalExpensesPaise,
    salaryExpensesPaise,
    monthly,
  } = accounts;
  const { cogsShare, expShare, netProfitPaise, profitShare, netMargin, grossMargin, grossProfitPaise } = summary;

  return (
    <>
      {/* 2. P&L EXECUTIVE SUMMARY - Icon-anchored + Visual Margin Bar */}
      <Card style={[styles.summaryCard, s.fillCard]}>
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardHeaderTitle, s.textMuted]}>PROFIT AND LOSS</Text>
          <Badge
            label={
              selectedPeriod === 'today'
                ? 'Today'
                : selectedPeriod === 'mtd'
                  ? 'This month'
                  : selectedPeriod === 'ytd'
                    ? 'This year'
                    : 'All time'
            }
            variant="neutral"
          />
        </View>
        <Text style={[styles.cardSubTitle, s.textFaint]}>From your paid bills and saved expenses</Text>

        {/* Proportional Revenue Split Bar */}
        {grossRevenuePaise > 0 && (
          <View style={[s.gap6, s.mb12]}>
            <View style={s.stackedBar}>
              <View style={[s.stackedSegment, s.fillNeutral, computed.widthPercent(cogsShare)]} />
              <View style={[s.stackedSegment, s.fillWarning, computed.widthPercent(expShare)]} />
              {netProfitPaise > 0 && (
                <View style={[s.stackedSegment, s.fillSuccess, computed.widthPercent(profitShare)]} />
              )}
            </View>
            <View style={[s.row, s.wrap, s.gap12]}>
              <Text style={[s.size12, s.textMuted]}>Stock Cost: {cogsShare}%</Text>
              <Text style={[s.size12, s.textWarning]}>Expenses: {expShare}%</Text>
              <Text style={[s.size12, netProfitPaise >= 0 ? s.textSuccess : s.textDanger]}>Left: {netMargin}%</Text>
            </View>
          </View>
        )}

        <View style={s.metricRowClean}>
          <View style={s.metricRowLeft}>
            <View style={[s.iconCircleSm, s.softPrimary]}>
              <IconifyIcon name="lucide:trending-up" size={15} color={colors.primary} />
            </View>
            <Text style={s.metricRowLabel}>{t.accounting.totalSales} (without GST)</Text>
          </View>
          <Text style={s.metricRowVal}>{formatPaise(grossRevenuePaise)}</Text>
        </View>

        <View style={s.metricRowClean}>
          <View style={s.metricRowLeft}>
            <View style={s.iconCircleSm}>
              <IconifyIcon name="lucide:box" size={15} color={colors.textSecondary} />
            </View>
            <Text style={s.metricRowLabel}>{t.accounting.purchaseCost}</Text>
          </View>
          <Text style={[s.metricRowVal, s.textMuted]}>-{formatPaise(cogsPaise)}</Text>
        </View>

        <View style={[styles.divider, s.fillBorder]} />

        <View style={s.metricRowClean}>
          <Text style={s.metricRowLabelStrong}>Profit before expenses ({grossMargin}%)</Text>
          <Text style={[s.metricRowVal, s.weight800]}>{formatPaise(grossProfitPaise)}</Text>
        </View>

        <View style={s.metricRowClean}>
          <View style={s.metricRowLeft}>
            <View style={[s.iconCircleSm, s.softWarning]}>
              <IconifyIcon name="lucide:receipt" size={15} color={colors.warning} />
            </View>
            <Text style={s.metricRowLabel}>{t.accounting.operatingExpenses}</Text>
          </View>
          <Text style={[s.metricRowVal, s.textMuted]}>-{formatPaise(generalExpensesPaise)}</Text>
        </View>

        <View style={s.metricRowClean}>
          <View style={s.metricRowLeft}>
            <View style={s.iconCircleSm}>
              <IconifyIcon name="lucide:users" size={15} color={colors.textSecondary} />
            </View>
            <Text style={s.metricRowLabel}>Staff pay</Text>
          </View>
          <Text style={[s.metricRowVal, s.textMuted]}>-{formatPaise(salaryExpensesPaise)}</Text>
        </View>

        <View style={[styles.divider, s.fillBorder, s.h1_5]} />

        <View style={s.metricRowClean}>
          <View>
            <Text style={s.metricRowLabelStrong}>{t.accounting.netProfit}</Text>
            <Text style={[s.size12, s.textFaint, s.mt1]}>{netMargin}% of sales</Text>
          </View>
          <View style={[s.alignEnd, s.gap4]}>
            <Text style={[styles.metricVal, s.text, s.weight800, s.size19]}>{formatPaise(netProfitPaise)}</Text>
            <Badge
              label={netProfitPaise >= 0 ? 'In profit' : 'In loss'}
              variant={netProfitPaise >= 0 ? 'success' : 'danger'}
            />
          </View>
        </View>
        {noCostPaise > 0 && <Notice tone="warning" text={noCostNote(noCostPaise)} />}
      </Card>

      {monthly && (
        <SeriesChart
          title="Sales and costs by month"
          kind="column"
          labels={monthly.labels}
          titles={monthly.titles}
          series={[
            { name: 'Sales', color: colors.chart1, values: monthly.sales },
            { name: 'Costs', color: colors.chart2, values: monthly.costs },
          ]}
          summary="Last 6 months, without GST. Costs are items sold, expenses and staff pay."
          emptyText="No sales or costs in the last 6 months."
        />
      )}
    </>
  );
}
