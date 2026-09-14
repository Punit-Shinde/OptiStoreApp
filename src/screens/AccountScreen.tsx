import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { KeyboardAwareContainer } from '../components/common/KeyboardAwareContainer';
import { useAppStore } from '../lib/store';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { IconifyIcon } from '../components/ui/IconifyIcon';

type AccountTab = 'profile' | 'subscription' | 'referrals' | 'security';

export const AccountScreen: React.FC = () => {
  const { colors, products, logout, themeMode, businessProfile, updateBusinessProfile, userSession } = useAppStore();
  const [activeTab, setActiveTab] = useState<AccountTab>('profile');

  const isDarkMode = colors.background === '#09090B' || colors.text === '#FAFAFA' || themeMode === 'dark';
  const primaryContrast = isDarkMode ? '#09090B' : '#FFFFFF';

  // Profile Form State bound to authentic business profile & user session
  const [profileForm, setProfileForm] = useState({
    name: userSession?.name || businessProfile.tradeName || 'Store Manager',
    email: userSession?.email || businessProfile.email || 'counter@store.local',
    phone: businessProfile.phone || '',
    role: userSession?.role || 'Store Owner & Administrator',
    bio: businessProfile.tagline || 'Store Administrator & Inventory Controller at OptiStore.',
  });

  // Password State
  const [passwords, setPasswords] = useState({
    current: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);

  const tabs: { id: AccountTab; label: string; icon: React.ReactNode }[] = [
    { id: 'profile', label: 'Profile', icon: <IconifyIcon name="lucide:user" size={16} color={activeTab === 'profile' ? primaryContrast : colors.textSecondary} /> },
    { id: 'subscription', label: 'Plan', icon: <IconifyIcon name="lucide:credit-card" size={16} color={activeTab === 'subscription' ? primaryContrast : colors.textSecondary} /> },
    { id: 'referrals', label: 'Referrals', icon: <IconifyIcon name="lucide:gift" size={16} color={activeTab === 'referrals' ? primaryContrast : colors.textSecondary} /> },
    { id: 'security', label: 'Security', icon: <IconifyIcon name="lucide:shield" size={16} color={activeTab === 'security' ? primaryContrast : colors.textSecondary} /> },
  ];

  const handleSaveProfile = async () => {
    try {
      await updateBusinessProfile({
        tradeName: profileForm.name.trim(),
        phone: profileForm.phone.trim(),
        tagline: profileForm.bio.trim(),
      });
      Alert.alert('Profile Saved', 'Account and store profile updated successfully!');
    } catch (err: any) {
      Alert.alert('Save Failed', err?.message || 'Could not save profile changes.');
    }
  };

  const handleUpdatePassword = () => {
    if (!passwords.current) {
      Alert.alert('Error', 'Please enter your current password.');
      return;
    }
    if (passwords.newPassword.length < 6) {
      Alert.alert('Error', 'New password must be at least 6 characters.');
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      Alert.alert('Error', 'New passwords do not match!');
      return;
    }
    setPasswords({ current: '', newPassword: '', confirmPassword: '' });
    Alert.alert('Success', 'Password changed successfully!');
  };

  const referralConversions = [
    { name: 'Apex Electronics Depot', plan: 'Pro Enterprise', date: 'Aug 24, 2026', commission: '₹480/mo' },
    { name: 'Metro Supermarket & Mart', plan: 'Pro Enterprise', date: 'Aug 18, 2026', commission: '₹480/mo' },
    { name: 'Chai & Coffeebar Lounge', plan: 'Standard Store', date: 'Aug 12, 2026', commission: '₹300/mo' },
    { name: 'Shree Sai Hardware', plan: 'Pro Enterprise', date: 'Jul 29, 2026', commission: '₹480/mo' },
    { name: 'Zenith Garment Boutique', plan: 'Standard Store', date: 'Jul 15, 2026', commission: '₹300/mo' },
  ];

  const renderProfileTab = () => (
    <Card style={styles.sectionCard}>
      {/* Avatar Header */}
      <View style={[styles.avatarRow, { borderBottomColor: colors.divider }]}>
        <View style={[styles.avatarCircle, { backgroundColor: colors.primary }]}>
          <Text style={[styles.avatarText, { color: primaryContrast }]}>
            {profileForm.name ? profileForm.name.slice(0, 2).toUpperCase() : 'OS'}
          </Text>
        </View>
        <View style={{ marginLeft: 14, flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <Text style={[styles.profileName, { color: colors.text }]}>{profileForm.name}</Text>
            <Badge label={profileForm.role} variant="primary" />
          </View>
          <Text style={[styles.profileEmail, { color: colors.textSecondary }]}>{profileForm.email}</Text>
          <Text style={[styles.profileJoined, { color: colors.textTertiary }]}>OptiStore Terminal Account • Verified</Text>
        </View>
      </View>

      {/* Form Fields */}
      <View style={styles.formGroup}>
        <Text style={[styles.formLabel, { color: colors.text }]}>Full Name *</Text>
        <TextInput
          style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          value={profileForm.name}
          onChangeText={(v) => setProfileForm({ ...profileForm, name: v })}
        />
      </View>

      <View style={styles.formGroup}>
        <Text style={[styles.formLabel, { color: colors.text }]}>Email Address (Read-only)</Text>
        <TextInput
          style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textTertiary }]}
          value={profileForm.email}
          editable={false}
        />
      </View>

      <View style={styles.formRow}>
        <View style={[styles.formGroup, { flex: 1, marginRight: 6 }]}>
          <Text style={[styles.formLabel, { color: colors.text }]}>Phone</Text>
          <TextInput
            style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
            value={profileForm.phone}
            onChangeText={(v) => setProfileForm({ ...profileForm, phone: v })}
          />
        </View>
        <View style={[styles.formGroup, { flex: 1, marginLeft: 6 }]}>
          <Text style={[styles.formLabel, { color: colors.text }]}>Designation</Text>
          <TextInput
            style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
            value={profileForm.role}
            onChangeText={(v) => setProfileForm({ ...profileForm, role: v })}
          />
        </View>
      </View>

      <View style={styles.formGroup}>
        <Text style={[styles.formLabel, { color: colors.text }]}>Bio / Notes</Text>
        <TextInput
          style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
          value={profileForm.bio}
          onChangeText={(v) => setProfileForm({ ...profileForm, bio: v })}
        />
      </View>

      <Button title="Save Profile Details" onPress={handleSaveProfile} style={{ marginTop: 12 }} />
    </Card>
  );

  const renderSubscriptionTab = () => (
    <View>
      {/* Active Plan Banner */}
      <Card style={[styles.sectionCard, { borderColor: colors.primary, borderWidth: 1 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[styles.smallLabel, { color: colors.textSecondary }]}>CURRENT ACTIVE PLAN</Text>
              <Badge label="Active" variant="success" />
            </View>
            <Text style={[styles.planTitle, { color: colors.text }]}>Pro Enterprise Tier</Text>
            <Text style={[styles.planDesc, { color: colors.textSecondary }]}>
              Billed annually at <Text style={{ fontWeight: '800', color: colors.text }}>₹1,999 / month</Text>
            </Text>
          </View>
        </View>

        {/* Quota Bars */}
        <View style={[styles.quotaGrid, { borderTopColor: colors.divider }]}>
          {[
            { label: 'Device Database', used: 'Local SQLite (Active)', pct: 1.0, barColor: colors.primary },
            { label: 'Catalog SKUs', used: `${products.length} / 5,000`, pct: Math.min(products.length / 5000, 1), barColor: colors.success },
          ].map((q, i) => (
            <View key={i} style={[styles.quotaItem, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={[styles.quotaLabel, { color: colors.textSecondary }]}>{q.label}</Text>
                <Text style={[styles.quotaValue, { color: colors.text }]}>{q.used}</Text>
              </View>
              <View style={[styles.progressBarBg, { backgroundColor: colors.inputBg }]}>
                <View style={[styles.progressBarFill, { width: `${q.pct * 100}%`, backgroundColor: q.barColor }]} />
              </View>
            </View>
          ))}
        </View>
      </Card>

      {/* Payment Method */}
      <Card style={styles.sectionCard}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Saved Payment Method</Text>
            <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>Used for recurring billing.</Text>
          </View>
          <Badge label="Default" variant="neutral" />
        </View>
        <View style={[styles.paymentCard, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
          <View style={[styles.visaBadge, { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}>
            <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '900' }}>VISA</Text>
          </View>
          <View style={{ marginLeft: 12, flex: 1 }}>
            <Text style={[styles.cardNumber, { color: colors.text }]}>•••• •••• •••• 4242</Text>
            <Text style={[styles.cardExpiry, { color: colors.textSecondary }]}>Expires 08/2028 • {businessProfile.tradeName || 'OptiStore Counter'}</Text>
          </View>
        </View>
      </Card>
    </View>
  );

  const renderReferralsTab = () => (
    <View>
      {/* Hero Card */}
      <Card style={[styles.sectionCard, { borderColor: colors.success, borderWidth: 1 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <View style={[styles.giftIcon, { backgroundColor: colors.successLight }]}>
            <IconifyIcon name="lucide:gift" size={22} color={colors.success} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Partner & Referral Program</Text>
            <Badge label="Earn 20% Recurring" variant="success" />
          </View>
        </View>
        <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
          Invite fellow store owners. Earn 20% recurring monthly commission for every active paid subscription forever.
        </Text>

        {/* Referral Link */}
        <View style={[styles.referralLinkBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
          <Text style={[styles.referralLinkLabel, { color: colors.textSecondary }]}>YOUR LINK:</Text>
          <Text style={[styles.referralLinkUrl, { color: colors.primary }]} numberOfLines={1}>
            https://optistore.io/ref/{(businessProfile.tradeName || 'store').toLowerCase().replace(/[^a-z0-9]+/g, '-')}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.copyBtn, { backgroundColor: colors.primary }]}
          onPress={() => Alert.alert('Copied!', 'Referral link copied to clipboard.')}
        >
          <IconifyIcon name="lucide:copy" size={14} color={primaryContrast} />
          <Text style={[styles.copyBtnText, { color: primaryContrast }]}>Copy Referral Link</Text>
        </TouchableOpacity>

        {/* 3 Metrics */}
        <View style={styles.metricsRow}>
          {[
            { label: 'Total Clicks', value: '148', sub: '+18% this month', valueColor: colors.text },
            { label: 'Signups', value: '12 Stores', sub: 'Active paying', valueColor: colors.success },
            { label: 'Credits', value: '₹2,450', sub: 'Payout available', valueColor: colors.text },
          ].map((m, i) => (
            <View key={i} style={[styles.metricCard, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
              <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>{m.label}</Text>
              <Text style={[styles.metricValue, { color: m.valueColor }]}>{m.value}</Text>
              <Text style={[styles.metricSub, { color: colors.textTertiary }]}>{m.sub}</Text>
            </View>
          ))}
        </View>
      </Card>

      {/* How It Works */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 10 }]}>How It Works</Text>
        {[
          { step: '1', title: 'Share Your Link', desc: 'Send your invite link to business acquaintances.' },
          { step: '2', title: 'They Subscribe', desc: 'When they sign up and activate a paid plan.' },
          { step: '3', title: 'Get 20% Monthly', desc: 'Receive payouts or offset your own subscription.' },
        ].map((s, i) => (
          <View key={i} style={[styles.stepRow, { borderBottomColor: colors.divider }]}>
            <View style={[styles.stepCircle, { backgroundColor: colors.primaryLight }]}>
              <Text style={{ color: colors.primary, fontWeight: '900', fontSize: 13 }}>{s.step}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.stepTitle, { color: colors.text }]}>{s.title}</Text>
              <Text style={[styles.stepDesc, { color: colors.textSecondary }]}>{s.desc}</Text>
            </View>
          </View>
        ))}
      </Card>

      {/* Recent Conversions */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 10 }]}>Recent Referral Conversions</Text>
        {referralConversions.map((r, i) => (
          <View key={i} style={[styles.conversionRow, { borderBottomColor: colors.divider }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.convName, { color: colors.text }]}>{r.name}</Text>
              <Text style={[styles.convPlan, { color: colors.textSecondary }]}>{r.plan} • {r.date}</Text>
            </View>
            <Text style={[styles.convCommission, { color: colors.success }]}>+{r.commission}</Text>
          </View>
        ))}
      </Card>
    </View>
  );

  const renderSecurityTab = () => (
    <View>
      {/* Change Password */}
      <Card style={styles.sectionCard}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <IconifyIcon name="lucide:key" size={18} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Change Password</Text>
        </View>
        <Text style={[styles.sectionSubtitle, { color: colors.textSecondary, marginBottom: 12 }]}>
          Ensure your account uses a strong password.
        </Text>

        <View style={styles.formGroup}>
          <Text style={[styles.formLabel, { color: colors.text }]}>Current Password *</Text>
          <TextInput
            style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
            secureTextEntry
            placeholder="••••••••"
            placeholderTextColor={colors.textTertiary}
            value={passwords.current}
            onChangeText={(v) => setPasswords({ ...passwords, current: v })}
          />
        </View>

        <View style={styles.formRow}>
          <View style={[styles.formGroup, { flex: 1, marginRight: 6 }]}>
            <Text style={[styles.formLabel, { color: colors.text }]}>New Password *</Text>
            <TextInput
              style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
              secureTextEntry
              placeholder="••••••••"
              placeholderTextColor={colors.textTertiary}
              value={passwords.newPassword}
              onChangeText={(v) => setPasswords({ ...passwords, newPassword: v })}
            />
          </View>
          <View style={[styles.formGroup, { flex: 1, marginLeft: 6 }]}>
            <Text style={[styles.formLabel, { color: colors.text }]}>Confirm *</Text>
            <TextInput
              style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
              secureTextEntry
              placeholder="••••••••"
              placeholderTextColor={colors.textTertiary}
              value={passwords.confirmPassword}
              onChangeText={(v) => setPasswords({ ...passwords, confirmPassword: v })}
            />
          </View>
        </View>

        <Button title="Update Password" onPress={handleUpdatePassword} style={{ marginTop: 4 }} />
      </Card>

      {/* 2FA */}
      <Card style={styles.sectionCard}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Two-Factor Authentication</Text>
              <Badge label={twoFactorEnabled ? 'Enabled' : 'Disabled'} variant={twoFactorEnabled ? 'success' : 'neutral'} />
            </View>
            <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
              Additional layer of security via authenticator or SMS OTP.
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.outlineBtn, { borderColor: colors.border }]}
            onPress={() => {
              setTwoFactorEnabled(!twoFactorEnabled);
              Alert.alert(twoFactorEnabled ? '2FA Disabled' : '2FA Enabled');
            }}
          >
            <Text style={[styles.outlineBtnText, { color: colors.text }]}>{twoFactorEnabled ? 'Manage' : 'Enable'}</Text>
          </TouchableOpacity>
        </View>
      </Card>

      {/* Active Sessions */}
      <Card style={styles.sectionCard}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Active Login Sessions</Text>
            <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>Devices authenticated to this account.</Text>
          </View>
          <TouchableOpacity
            style={[styles.outlineBtn, { borderColor: colors.danger }]}
            onPress={() => {
              logout();
            }}
          >
            <IconifyIcon name="lucide:log-out" size={12} color={colors.danger} />
            <Text style={[styles.outlineBtnText, { color: colors.danger, marginLeft: 4 }]}>Log Out</Text>
          </TouchableOpacity>
        </View>

        {/* Session 1: Current */}
        <View style={[styles.sessionRow, { borderBottomColor: colors.divider }]}>
          <View style={[styles.sessionIcon, { backgroundColor: colors.successLight }]}>
            <IconifyIcon name="lucide:laptop" size={18} color={colors.success} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[styles.sessionDevice, { color: colors.text }]}>Windows PC • Chrome</Text>
              <Badge label="Current" variant="success" />
            </View>
            <Text style={[styles.sessionMeta, { color: colors.textSecondary }]}>Mumbai, India • IP: 103.24.88.19 • Active now</Text>
          </View>
        </View>

        {/* Session 2: Mobile */}
        <View style={styles.sessionRow}>
          <View style={[styles.sessionIcon, { backgroundColor: colors.inputBg }]}>
            <IconifyIcon name="lucide:smartphone" size={18} color={colors.textSecondary} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.sessionDevice, { color: colors.text }]}>Mobile • Safari on iOS</Text>
            <Text style={[styles.sessionMeta, { color: colors.textSecondary }]}>Mumbai, India • IP: 103.24.88.24 • 2 hours ago</Text>
          </View>
        </View>
      </Card>
    </View>
  );

  return (
    <KeyboardAwareContainer
      style={{ ...styles.container, backgroundColor: colors.background }}
      contentContainerStyle={styles.scrollContent}
    >
      <Text style={[styles.pageTitle, { color: colors.text }]}>Account & Profile</Text>
      <Text style={[styles.pageSubtitle, { color: colors.textSecondary }]}>
        Manage personal profile, subscription, referrals, and security.
      </Text>

      {/* Tab Switcher */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabBar}
        contentContainerStyle={styles.tabScrollContent}
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[
                styles.tabBtn,
                isActive && { backgroundColor: colors.primary },
              ]}
              activeOpacity={0.8}
              onPress={() => setActiveTab(tab.id)}
            >
              {tab.icon}
              <Text
                style={[
                  styles.tabBtnText,
                  { color: isActive ? primaryContrast : colors.text },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Tab Content */}
      {activeTab === 'profile' && renderProfileTab()}
      {activeTab === 'subscription' && renderSubscriptionTab()}
      {activeTab === 'referrals' && renderReferralsTab()}
      {activeTab === 'security' && renderSecurityTab()}
    </KeyboardAwareContainer>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 80 },
  pageTitle: { fontSize: 22, fontWeight: '800', marginBottom: 2 },
  pageSubtitle: { fontSize: 12, marginBottom: 14, lineHeight: 18 },
  tabBar: { marginBottom: 14, flexGrow: 0 },
  tabScrollContent: { paddingHorizontal: 4, gap: 8 },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'transparent',
    gap: 6,
  },
  tabBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  sectionCard: { marginBottom: 14 },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  sectionSubtitle: { fontSize: 12, lineHeight: 18 },
  smallLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' as const },
  avatarRow: { flexDirection: 'row', alignItems: 'center', paddingBottom: 80, marginBottom: 14, borderBottomWidth: 1 },
  avatarCircle: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontWeight: '900', fontSize: 20 },
  profileName: { fontSize: 15, fontWeight: '800' },
  profileEmail: { fontSize: 11, marginTop: 2 },
  profileJoined: { fontSize: 10, marginTop: 2 },
  formGroup: { marginBottom: 10 },
  formLabel: { fontSize: 12, fontWeight: '700', marginBottom: 4 },
  formInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13 },
  formRow: { flexDirection: 'row' },
  planTitle: { fontSize: 20, fontWeight: '900', marginTop: 4 },
  planDesc: { fontSize: 12, marginTop: 2 },
  quotaGrid: { flexDirection: 'row', gap: 8, marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
  quotaItem: { flex: 1, padding: 10, borderRadius: 12, borderWidth: 1 },
  quotaLabel: { fontSize: 10, fontWeight: '500' },
  quotaValue: { fontSize: 11, fontWeight: '800' },
  progressBarBg: { height: 5, borderRadius: 3, overflow: 'hidden', marginTop: 4 },
  progressBarFill: { height: '100%', borderRadius: 3 },
  paymentCard: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 14, borderWidth: 1 },
  visaBadge: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  cardNumber: { fontSize: 13, fontWeight: '700' },
  cardExpiry: { fontSize: 11, marginTop: 2 },
  giftIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  referralLinkBox: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 12, borderWidth: 1, marginTop: 12, gap: 6 },
  referralLinkLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  referralLinkUrl: { fontSize: 11, fontWeight: '600', flex: 1 },
  copyBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 12, marginTop: 10, gap: 6 },
  copyBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  metricsRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  metricCard: { flex: 1, padding: 10, borderRadius: 12, borderWidth: 1 },
  metricLabel: { fontSize: 10, fontWeight: '500' },
  metricValue: { fontSize: 18, fontWeight: '900', marginTop: 2 },
  metricSub: { fontSize: 9, marginTop: 2 },
  stepRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1 },
  stepCircle: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  stepTitle: { fontSize: 13, fontWeight: '700' },
  stepDesc: { fontSize: 11, marginTop: 2 },
  conversionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1 },
  convName: { fontSize: 13, fontWeight: '700' },
  convPlan: { fontSize: 11, marginTop: 2 },
  convCommission: { fontSize: 13, fontWeight: '800' },
  outlineBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1 },
  outlineBtnText: { fontSize: 11, fontWeight: '700' },
  sessionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1 },
  sessionIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  sessionDevice: { fontSize: 13, fontWeight: '700' },
  sessionMeta: { fontSize: 11, marginTop: 2 },
});
