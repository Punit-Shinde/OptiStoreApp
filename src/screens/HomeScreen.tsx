import React, { useMemo } from 'react';
import { Image, ScrollView, TouchableOpacity, View } from 'react-native';
import { Text } from '../components/ui/Text';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { LoadArea } from '../components/ui/LoadArea';
import { Skeleton } from '../components/ui/Skeleton';
import { SeriesChart, rupees } from '../components/ui/Charts';
import { Avatar } from '../components/ui/Avatar';
import { HeroCard } from '../components/ui/HeroCard';

import { IconifyIcon, type IconifyName } from '../components/ui/IconifyIcon';
import { useAppStore } from '../lib/store';
import { tourRef, tourScrollRef } from '../lib/tourTargets';
import { getDatabase } from '../lib/db';
import { getDrawerCash } from '../lib/drawer';
import { getContactBalances } from '../lib/khataEngine';
import { getPeriod, loadSalesTrend } from '../lib/salesSeries';
import { useStyles } from '../styles/useStyles';
import { useStore } from 'zustand';
import { sessionResource } from '../stores/resource';
import { useRead } from '../stores/useResource';

export type HomeAction =
  'new-bill' | 'add-product' | 'receive-payment' | 'scan-bill' | 'register' | 'invoices' | 'khata' | 'alerts';

interface Props {
  lowStockCount: number;
  pendingCount: number;
  backupOverdue: boolean;
  onAction: (action: HomeAction) => void;
  onOpenBill: (id: string) => void;
}

interface Today {
  trend: number[];
  bills: number;
  udhar: number;
  owingCount: number;
  drawer: { openedAt: number; expected: number } | null;
}

/** Today's numbers, in paise */
const todayStore = sessionResource<Today>();
const loadToday = () =>
  todayStore.run(async () => {
    const db = await getDatabase();
    const midnight = new Date().setHours(0, 0, 0, 0);
    const trend = await loadSalesTrend(db, getPeriod('7D'));
    const bills = await db.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM transactions
         WHERE transaction_type = 'SALE' AND status IN ('COMPLETED', 'Paid') AND is_deleted = 0 AND created_at >= ?`,
      [midnight],
    );
    const owing = (await getContactBalances(db, 'CUSTOMER')).filter((c) => c.calculatedBalance > 0);
    return {
      trend: trend.current,
      bills: bills?.n ?? 0,
      udhar: owing.reduce((sum, c) => sum + c.calculatedBalance, 0),
      owingCount: owing.length,
      drawer: await getDrawerCash(db),
    };
  });

export const HomeScreen: React.FC<Props> = ({ lowStockCount, pendingCount, backupOverdue, onAction, onOpenBill }) => {
  const { businessProfile, businessConfig, invoices, customers, featureFlags, userSession, t } = useAppStore(
    'businessProfile',
    'businessConfig',
    'invoices',
    'customers',
    'featureFlags',
    'userSession',
    't',
  );
  const { s, colors } = useStyles();
  const { status, data: today } = useStore(todayStore);
  useRead(loadToday, invoices, customers);

  // Read again with the numbers, so the days are right after midnight
  // eslint-disable-next-line react-hooks/exhaustive-deps -- today is what changes the week
  const week = useMemo(() => getPeriod('7D'), [today]);
  const now = new Date();
  const greeting = now.getHours() < 12 ? t.hero.morning : now.getHours() < 17 ? t.hero.afternoon : t.hero.evening;
  const recent = invoices.slice(0, 3);

  const quick: { action: HomeAction; label: string; icon: IconifyName }[] = [
    { action: 'new-bill', label: 'New Bill', icon: 'lucide:shopping-bag' },
    { action: 'add-product', label: 'Add Product', icon: 'lucide:plus-circle' },
    ...(featureFlags.enableKhataCRM
      ? [{ action: 'receive-payment', label: 'Receive Payment', icon: 'lucide:banknote' } as const]
      : []),
    { action: 'scan-bill', label: 'Scan Bill', icon: 'lucide:scan-line' },
  ];

  const attention: { key: string; text: string; icon: IconifyName; tone: 'danger' | 'warning'; action: HomeAction }[] =
    [];
  if (pendingCount) {
    attention.push({
      key: 'upi',
      text: `${pendingCount} UPI ${pendingCount === 1 ? 'bill is' : 'bills are'} not marked paid`,
      icon: 'lucide:receipt',
      tone: 'warning',
      action: 'invoices',
    });
  }
  if (lowStockCount) {
    attention.push({
      key: 'stock',
      text: `${lowStockCount} ${lowStockCount === 1 ? 'item is' : 'items are'} low on stock`,
      icon: 'lucide:box',
      tone: 'warning',
      action: 'alerts',
    });
  }
  if (backupOverdue) {
    attention.push({
      key: 'backup',
      text: 'Time to back up',
      icon: 'lucide:alert-triangle',
      tone: 'danger',
      action: 'alerts',
    });
  }

  if (!today) {
    return (
      <ScrollView style={s.screen} contentContainerStyle={s.screenContent} showsVerticalScrollIndicator={false}>
        <LoadArea state={status} skeleton={<Skeleton hero cards={3} />} onRetry={loadToday} />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      ref={tourScrollRef('home.scroll')}
      style={s.screen}
      contentContainerStyle={s.screenContent}
      showsVerticalScrollIndicator={false}
    >
      <LoadArea state="success" skeleton={null} onRetry={loadToday} style={s.gap12}>
        <HeroCard
          picture={
            businessProfile.logoUrl ? (
              <Avatar value={businessProfile.logoUrl} name={businessProfile.tradeName} size="hero" />
            ) : userSession?.avatar ? (
              <Avatar value={userSession.avatar} name={userSession.name} size="hero" />
            ) : (
              <Image source={require('../../assets/logo.png')} style={s.storeMark} accessible={false} />
            )
          }
          title={businessProfile.tradeName || 'My Store'}
          wholeTitle
          subtitle={[greeting, userSession?.name].filter(Boolean).join(', ')}
          badge={<Badge label={businessConfig.title.split(' (')[0]} variant="neutral" />}
        >
          <View ref={tourRef('home.sales')} collapsable={false}>
            <View style={s.heroStatRow}>
              <Text style={s.statTitle}>Today&apos;s sales (without GST)</Text>
              <Text style={s.heroDate}>
                {now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
              </Text>
            </View>
            <Text style={s.heroValue}>{rupees(today.trend[6])}</Text>
            <Text style={s.chartPoint}>
              {today.bills} {today.bills === 1 ? 'bill' : 'bills'} today • Yesterday: {rupees(today.trend[5])}
            </Text>
          </View>
        </HeroCard>

        <View ref={tourRef('home.quick')} collapsable={false} style={s.quickRow}>
          {quick.map((q) => (
            <TouchableOpacity
              key={q.action}
              style={s.quickButton}
              activeOpacity={0.8}
              onPress={() => onAction(q.action)}
              accessibilityRole="button"
            >
              <View style={s.quickIcon}>
                <IconifyIcon name={q.icon} size={22} color={colors.primary} />
              </View>
              <Text style={s.quickLabel} numberOfLines={2}>
                {q.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {featureFlags.enableCashRegister ? (
          <Card ref={tourRef('home.drawer')} style={s.homeRow}>
            <View style={[s.iconCircle, !today.drawer && s.fillElevated]}>
              <IconifyIcon
                name="lucide:wallet"
                size={18}
                color={today.drawer ? colors.primary : colors.textSecondary}
              />
            </View>
            <View style={s.fill}>
              <Text style={s.statTitle}>Cash drawer</Text>
              <Text style={s.homeValue}>{today.drawer ? rupees(today.drawer.expected) : 'Not open'}</Text>
              <Text style={s.chartPoint}>
                {today.drawer
                  ? `Since ${new Date(today.drawer.openedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`
                  : 'Open it to take cash'}
              </Text>
            </View>
            <Button
              title={today.drawer ? 'Close' : 'Open'}
              variant={today.drawer ? 'outline' : 'primary'}
              size="sm"
              onPress={() => onAction('register')}
            />
          </Card>
        ) : null}

        {attention.length ? (
          <Card style={s.homeList}>
            <Text style={s.chartTitle}>To do</Text>
            {attention.map((a) => (
              <TouchableOpacity
                key={a.key}
                style={s.homeLine}
                onPress={() => onAction(a.action)}
                accessibilityRole="button"
              >
                <View style={[s.iconCircleSm, a.tone === 'danger' ? s.softDanger : s.softWarning]}>
                  <IconifyIcon name={a.icon} size={16} color={colors[a.tone]} />
                </View>
                <Text style={s.homeLineText}>{a.text}</Text>
                <IconifyIcon name="lucide:chevron-right" size={16} color={colors.textSecondary} />
              </TouchableOpacity>
            ))}
          </Card>
        ) : null}

        {featureFlags.enableKhataCRM ? (
          <TouchableOpacity
            ref={tourRef('home.udhar')}
            activeOpacity={0.8}
            onPress={() => onAction('khata')}
            accessibilityRole="button"
          >
            <Card style={s.homeRow}>
              <View style={[s.iconCircle, today.udhar > 0 ? s.softWarning : s.softSuccess]}>
                <IconifyIcon name="lucide:users" size={18} color={today.udhar > 0 ? colors.warning : colors.success} />
              </View>
              <View style={s.fill}>
                <Text style={s.statTitle}>Total udhar to receive</Text>
                <Text style={s.homeValue}>{rupees(today.udhar)}</Text>
                <Text style={s.chartPoint}>
                  {today.owingCount
                    ? `From ${today.owingCount} ${today.owingCount === 1 ? 'customer' : 'customers'}`
                    : 'Nobody owes you anything'}
                </Text>
              </View>
              <IconifyIcon name="lucide:chevron-right" size={18} color={colors.textSecondary} />
            </Card>
          </TouchableOpacity>
        ) : null}

        <Card style={s.homeList}>
          <View style={s.chartHeader}>
            <Text style={s.chartTitle}>Recent bills (with GST)</Text>
            {recent.length ? (
              <TouchableOpacity style={s.chartToggle} onPress={() => onAction('invoices')} accessibilityRole="button">
                <Text style={s.linkText}>See all</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          {recent.length === 0 ? <Text style={s.emptyLine}>Your bills will show here.</Text> : null}
          {recent.map((inv) => (
            <TouchableOpacity
              key={inv.id}
              style={s.homeLine}
              onPress={() => onOpenBill(inv.id)}
              accessibilityRole="button"
            >
              <View style={s.avatarCircle}>
                <Text style={s.avatarText}>{(inv.customerName || 'W').slice(0, 1).toUpperCase()}</Text>
              </View>
              <View style={s.fill}>
                <Text asIs style={s.optionText} numberOfLines={1}>
                  {inv.customerName}
                </Text>
                <Text style={s.optionDetail}>
                  {inv.invoiceNumber} • {inv.paymentMethod} • {inv.date}
                </Text>
              </View>
              <View style={s.homeLineEnd}>
                <Text style={s.legendValue}>{rupees(inv.totalAmount * 100)}</Text>
                {inv.status !== 'Paid' ? (
                  <Badge label={inv.status} variant={inv.status === 'Pending' ? 'warning' : 'neutral'} />
                ) : null}
              </View>
            </TouchableOpacity>
          ))}
        </Card>

        <SeriesChart
          title="Sales, last 7 days (without GST)"
          kind="column"
          labels={week.labels}
          titles={week.titles}
          series={[{ name: 'Sales', color: colors.chart1, values: week.labels.map((_, i) => today.trend[i] ?? 0) }]}
          summary="Total for 7 days"
          emptyText="No sales in the last 7 days."
        />
      </LoadArea>
    </ScrollView>
  );
};
