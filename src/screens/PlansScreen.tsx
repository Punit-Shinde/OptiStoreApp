import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { IconifyIcon } from '../components/ui/IconifyIcon';

interface Plan {
  id: string;
  name: string;
  monthlyPrice: number;
  yearlyPrice: number;
  description: string;
  features: string[];
  highlighted?: boolean;
}

const PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Free Starter',
    monthlyPrice: 0,
    yearlyPrice: 0,
    description: 'Perfect for single store testing and basic catalog setup.',
    features: ['1 Store Register', 'Offline Local SQLite', '100 Catalog SKUs', 'Basic POS Billing', 'Community Support'],
  },
  {
    id: 'standard',
    name: 'Standard',
    monthlyPrice: 19,
    yearlyPrice: 15,
    description: 'Great for growing retail stores needing stock control.',
    features: ['3 Store Registers', 'Thermal Printer Integration', '1,000 Catalog SKUs', 'Advanced Tax Invoicing', 'Email & Chat Support'],
  },
  {
    id: 'pro',
    name: 'Pro Enterprise',
    monthlyPrice: 29,
    yearlyPrice: 24,
    description: 'Designed for high volume wholesale and multi-store outlets.',
    features: ['5 Store Registers', 'Local Multi-Counter Mode', '5,000 Catalog SKUs', 'Partial Returns & Restock', 'Priority 24/7 Support'],
    highlighted: true,
  },
  {
    id: 'ultimate',
    name: 'Ultimate',
    monthlyPrice: 49,
    yearlyPrice: 39,
    description: 'Unlimited multi-terminal warehouses and cafe networks.',
    features: ['Unlimited Registers', 'Automated Local Backups', 'Unlimited Catalog SKUs', 'Automated Low-Stock Alerts', 'Dedicated Account Manager'],
  },
  {
    id: 'agency',
    name: 'Agency White-Label',
    monthlyPrice: 99,
    yearlyPrice: 79,
    description: 'Custom offline-first deployment for retail networks.',
    features: ['Custom Store Branding', 'Custom Thermal Templates', 'Local Export & Sync Tools', 'Hardware Support', 'Custom Integration Manager'],
  },
];

export const PlansScreen: React.FC = () => {
  const { colors, themeMode } = useAppStore();
  const isDarkMode = colors.background === '#09090B' || colors.text === '#FAFAFA' || themeMode === 'dark';
  const primaryContrast = isDarkMode ? '#09090B' : '#FFFFFF';

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [currentPlan, setCurrentPlan] = useState('pro');

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <Text style={[styles.pageTitle, { color: colors.text }]}>Plans & Subscriptions</Text>
      <Text style={[styles.pageSubtitle, { color: colors.textSecondary }]}>
        Choose the right subscription tier for your business scale.
      </Text>

      {/* Billing Cycle Toggle */}
      <View style={[styles.cycleToggle, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
        <TouchableOpacity
          style={[styles.cycleBtn, { backgroundColor: billingCycle === 'monthly' ? colors.primary : 'transparent' }]}
          onPress={() => setBillingCycle('monthly')}
        >
          <Text style={[styles.cycleBtnText, { color: billingCycle === 'monthly' ? primaryContrast : colors.textSecondary }]}>
            Monthly
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.cycleBtn, { backgroundColor: billingCycle === 'yearly' ? colors.primary : 'transparent' }]}
          onPress={() => setBillingCycle('yearly')}
        >
          <Text style={[styles.cycleBtnText, { color: billingCycle === 'yearly' ? primaryContrast : colors.textSecondary }]}>
            Yearly
          </Text>
          <View style={[styles.saveBadge, { backgroundColor: colors.success }]}>
            <Text style={styles.saveBadgeText}>-20%</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Plans */}
      {PLANS.map((plan) => {
        const isCurrent = currentPlan === plan.id;
        const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;

        return (
          <Card
            key={plan.id}
            style={[
              styles.planCard,
              plan.highlighted && { borderColor: colors.primary, borderWidth: 2 },
              isCurrent && { borderColor: colors.success, borderWidth: 2 },
            ]}
          >
            {/* Most Popular Ribbon */}
            {plan.highlighted && !isCurrent && (
              <View style={[styles.ribbon, { backgroundColor: colors.primary }]}>
                <IconifyIcon name="lucide:sparkles" size={11} color={primaryContrast} />
                <Text style={[styles.ribbonText, { color: primaryContrast }]}>MOST POPULAR</Text>
              </View>
            )}

            {/* Current Plan Ribbon */}
            {isCurrent && (
              <View style={[styles.ribbon, { backgroundColor: colors.success }]}>
                <IconifyIcon name="lucide:check" size={11} color="#FFFFFF" />
                <Text style={styles.ribbonText}>CURRENT PLAN</Text>
              </View>
            )}

            <View style={styles.planHeader}>
              <Text style={[styles.planName, { color: colors.text }]}>{plan.name}</Text>
              <Text style={[styles.planDescription, { color: colors.textSecondary }]}>{plan.description}</Text>
            </View>

            {/* Price */}
            <View style={[styles.priceRow, { borderTopColor: colors.divider }]}>
              <Text style={[styles.priceAmount, { color: colors.text }]}>${price}</Text>
              <Text style={[styles.pricePer, { color: colors.textSecondary }]}> / month</Text>
            </View>
            {billingCycle === 'yearly' && price > 0 && (
              <Text style={[styles.priceBilledAnnually, { color: colors.textTertiary }]}>
                Billed annually (${price * 12}/yr)
              </Text>
            )}

            {/* Features */}
            <View style={[styles.featuresSection, { borderTopColor: colors.divider }]}>
              <Text style={[styles.featuresLabel, { color: colors.textSecondary }]}>WHAT'S INCLUDED:</Text>
              {plan.features.map((feat, idx) => (
                <View key={idx} style={styles.featureRow}>
                  <IconifyIcon name="lucide:check" size={14} color={colors.success} />
                  <Text style={[styles.featureText, { color: colors.text }]}>{feat}</Text>
                </View>
              ))}
            </View>

            {/* CTA Button */}
            <TouchableOpacity
              style={[
                styles.planBtn,
                {
                  backgroundColor: isCurrent
                    ? 'transparent'
                    : plan.highlighted
                      ? colors.primary
                      : colors.inputBg,
                  borderColor: isCurrent ? colors.success : plan.highlighted ? colors.primary : colors.border,
                  borderWidth: isCurrent ? 1 : 0,
                },
              ]}
              onPress={() => {
                setCurrentPlan(plan.id);
                Alert.alert('Plan Changed', `Switched to ${plan.name} plan!`);
              }}
            >
              <Text
                style={[
                  styles.planBtnText,
                  {
                    color: isCurrent
                      ? colors.success
                      : plan.highlighted
                        ? primaryContrast
                        : colors.text,
                  },
                ]}
              >
                {isCurrent ? 'Current Plan' : 'Upgrade Plan'}
              </Text>
            </TouchableOpacity>
          </Card>
        );
      })}

      {/* Referral CTA Banner */}
      <Card style={[styles.referralBanner, { borderColor: colors.success, borderWidth: 1 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={[styles.giftIcon, { backgroundColor: colors.successLight }]}>
            <IconifyIcon name="lucide:gift" size={20} color={colors.success} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text style={[styles.referralTitle, { color: colors.text }]}>Partner & Referral Program</Text>
              <Badge label="20% Commission" variant="success" />
            </View>
            <Text style={[styles.referralDesc, { color: colors.textSecondary }]}>
              Track clicks, conversions & credits in Account Settings.
            </Text>
          </View>
        </View>
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 80 },
  pageTitle: { fontSize: 22, fontWeight: '800', marginBottom: 2 },
  pageSubtitle: { fontSize: 12, marginBottom: 14, lineHeight: 18 },
  cycleToggle: { flexDirection: 'row', borderRadius: 14, borderWidth: 1, padding: 4, marginBottom: 16 },
  cycleBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 10, gap: 6 },
  cycleBtnText: { fontSize: 13, fontWeight: '700' },
  saveBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  saveBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900' },
  planCard: { marginBottom: 14, overflow: 'hidden' },
  ribbon: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 5, gap: 4, marginBottom: 10, borderRadius: 8, marginHorizontal: -2, marginTop: -2 },
  ribbonText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  planHeader: { marginBottom: 10 },
  planName: { fontSize: 17, fontWeight: '800' },
  planDescription: { fontSize: 12, marginTop: 4, lineHeight: 17 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', paddingTop: 10, marginTop: 8, borderTopWidth: 1 },
  priceAmount: { fontSize: 32, fontWeight: '900' },
  pricePer: { fontSize: 13, fontWeight: '500' },
  priceBilledAnnually: { fontSize: 10, marginTop: 2 },
  featuresSection: { marginTop: 10, paddingTop: 10, borderTopWidth: 1 },
  featuresLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8, marginBottom: 8 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  featureText: { fontSize: 12, fontWeight: '500' },
  planBtn: { marginTop: 14, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  planBtnText: { fontSize: 13, fontWeight: '800' },
  referralBanner: { marginBottom: 20 },
  giftIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  referralTitle: { fontSize: 14, fontWeight: '800' },
  referralDesc: { fontSize: 11, marginTop: 4 },
});
