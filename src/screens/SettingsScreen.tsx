import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useAppStore } from '../lib/store';
import { BUSINESS_CONFIGS } from '../lib/businessConfig';
import { INDIAN_STATES } from '../lib/taxEngine';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import type { ThemeMode } from '../lib/theme';

export const SettingsScreen: React.FC = () => {
  const {
    businessProfile,
    updateBusinessProfile,
    businessType,
    setBusinessType,
    loadSampleDataForModel,
    clearAllData,
    themeMode,
    setThemeMode,
    colors,
  } = useAppStore();

  const [tradeName, setTradeName] = useState(businessProfile.tradeName);
  const [legalName, setLegalName] = useState(businessProfile.legalName);
  const [gstin, setGstin] = useState(businessProfile.gstin);
  const [pan, setPan] = useState(businessProfile.pan);
  const [stateCode, setStateCode] = useState(businessProfile.stateCode);
  const [address, setAddress] = useState(businessProfile.address);
  const [phone, setPhone] = useState(businessProfile.phone);
  const [email, setEmail] = useState(businessProfile.email);
  const [bankName, setBankName] = useState(businessProfile.bankName || '');
  const [bankAccountNumber, setBankAccountNumber] = useState(businessProfile.bankAccountNumber || '');
  const [bankIfsc, setBankIfsc] = useState(businessProfile.bankIfsc || '');
  const [upiId, setUpiId] = useState(businessProfile.upiId || '');

  const handleSaveProfile = () => {
    const selectedState = INDIAN_STATES.find((s) => s.code === stateCode);

    updateBusinessProfile({
      tradeName,
      legalName,
      gstin,
      pan,
      stateCode,
      stateName: selectedState ? selectedState.name : 'State',
      address,
      phone,
      email,
      bankName,
      bankAccountNumber,
      bankIfsc,
      upiId,
    });

    Alert.alert('Profile Saved', 'Business GST and store profile updated successfully.');
  };

  const handleLoadSampleData = () => {
    Alert.alert(
      'Load Sample Data',
      `This will populate sample products, suppliers, customers, and invoices tailored for ${BUSINESS_CONFIGS[businessType].title}. Continue?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Load Sample Data',
          onPress: () => {
            loadSampleDataForModel(businessType);
            Alert.alert('Data Loaded', `Sample dataset for ${BUSINESS_CONFIGS[businessType].title} loaded successfully.`);
          },
        },
      ]
    );
  };

  const handleClearData = () => {
    Alert.alert(
      'Clear All Local Data',
      'This will remove all products, suppliers, customers, and invoices stored locally on this device. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Data',
          style: 'destructive',
          onPress: () => {
            clearAllData();
            Alert.alert('Storage Cleared', 'All local data has been cleared.');
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { color: colors.text }]}>Settings & Business Profile</Text>

      {/* Theme Switcher */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Appearance & Theme</Text>
        <View style={styles.themeRow}>
          {[
            { id: 'light', label: 'Light', icon: 'lucide:sun' as const },
            { id: 'dark', label: 'Dark', icon: 'lucide:moon' as const },
            { id: 'system', label: 'System', icon: 'lucide:laptop' as const },
          ].map((t) => (
            <TouchableOpacity
              key={t.id}
              style={[
                styles.themeBtn,
                { backgroundColor: themeMode === t.id ? colors.primary : colors.inputBg },
              ]}
              onPress={() => setThemeMode(t.id as ThemeMode)}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <IconifyIcon
                  name={t.icon}
                  size={14}
                  color={themeMode === t.id ? '#FFF' : colors.text}
                />
                <Text style={{ color: themeMode === t.id ? '#FFF' : colors.text, fontWeight: '700', fontSize: 12 }}>
                  {t.label}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </Card>

      {/* 5 Business Operational Models Switcher */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Business Operational Model</Text>
        <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
          Select your business vertical to dynamically adjust capability flags, BOM tools, and default sales channels.
        </Text>

        {Object.values(BUSINESS_CONFIGS).map((cfg) => {
          const isSelected = businessType === cfg.id;

          return (
            <TouchableOpacity
              key={cfg.id}
              style={[
                styles.modelCard,
                {
                  backgroundColor: isSelected ? colors.primaryLight : colors.surfaceElevated,
                  borderColor: isSelected ? colors.primary : colors.border,
                },
              ]}
              onPress={() => setBusinessType(cfg.id)}
            >
              <View style={styles.modelHeader}>
                <Text style={[styles.modelTitle, { color: isSelected ? colors.primary : colors.text }]}>
                  {cfg.title}
                </Text>
                {isSelected && <Badge label="Active Model" variant="primary" />}
              </View>
            </TouchableOpacity>
          );
        })}
      </Card>

      {/* Legal & GST Profile */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Legal Business & GST Profile</Text>

        <Input label="Store / Trade Name" value={tradeName} onChangeText={setTradeName} />
        <Input label="Legal Company Name" value={legalName} onChangeText={setLegalName} />
        <Input label="Store GSTIN" value={gstin} onChangeText={setGstin} autoCapitalize="characters" />
        <Input label="PAN Number" value={pan} onChangeText={setPan} autoCapitalize="characters" />
        
        <View style={styles.rowInputs}>
          <Input
            label="State Code"
            value={stateCode}
            onChangeText={setStateCode}
            keyboardType="numeric"
            containerStyle={{ flex: 1, marginRight: 6 }}
          />
          <Input
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            containerStyle={{ flex: 1, marginLeft: 6 }}
          />
        </View>

        <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
        <Input label="Billing Address" value={address} onChangeText={setAddress} multiline numberOfLines={2} />

        <Text style={[styles.subHeader, { color: colors.text }]}>Bank & UPI Payment Details</Text>
        <Input label="Bank Name" value={bankName} onChangeText={setBankName} placeholder="HDFC Bank" />
        <Input label="Account Number" value={bankAccountNumber} onChangeText={setBankAccountNumber} keyboardType="numeric" />
        <Input label="IFSC Code" value={bankIfsc} onChangeText={setBankIfsc} autoCapitalize="characters" />
        <Input label="UPI ID" value={upiId} onChangeText={setUpiId} placeholder="store@upi" />

        <Button title="Save Profile Settings" onPress={handleSaveProfile} style={{ marginTop: 12 }} />
      </Card>

      {/* Local Storage & Data Actions */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Data Management (AsyncStorage)</Text>
        <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
          All data is saved locally on your device. You can optionally load sample catalog data or wipe all local storage.
        </Text>

        <Button
          title="Load Sample Catalog Data"
          variant="secondary"
          onPress={handleLoadSampleData}
          style={{ marginBottom: 10 }}
        />

        <Button
          title="Clear All Local Data"
          variant="destructive"
          onPress={handleClearData}
        />
      </Card>

      {/* Integrations Hub */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Integrations Hub</Text>
        <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
          Connect third-party services to automate payments, messaging, and accounting exports.
        </Text>

        {[
          {
            icon: 'lucide:qr-code' as const,
            title: 'UPI Dynamic QR Payments',
            desc: 'Generate real-time UPI QR codes for instant checkout payments.',
            connected: !!businessProfile.upiId,
            color: '#8B5CF6',
          },
          {
            icon: 'lucide:message-square' as const,
            title: 'WhatsApp Business API',
            desc: 'Send invoices and order confirmations via WhatsApp.',
            connected: false,
            color: '#22C55E',
          },
          {
            icon: 'lucide:credit-card' as const,
            title: 'Razorpay / Stripe Gateway',
            desc: 'Accept online card and UPI payments through payment gateway.',
            connected: false,
            color: '#3B82F6',
          },
          {
            icon: 'lucide:layers' as const,
            title: 'Tally / Zoho Books Export',
            desc: 'Export invoices and ledger data as JSON or CSV for accounting.',
            connected: false,
            color: '#F59E0B',
          },
        ].map((integration, i) => (
          <View
            key={i}
            style={[styles.integrationCard, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
          >
            <View style={[styles.integrationIcon, { backgroundColor: `${integration.color}15` }]}>
              <IconifyIcon name={integration.icon} size={20} color={integration.color} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Text style={[styles.integrationTitle, { color: colors.text }]}>{integration.title}</Text>
                <Badge
                  label={integration.connected ? 'Connected' : 'Not Connected'}
                  variant={integration.connected ? 'success' : 'neutral'}
                />
              </View>
              <Text style={[styles.integrationDesc, { color: colors.textSecondary }]}>{integration.desc}</Text>
            </View>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 80,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 16,
  },
  sectionCard: {
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  sectionSubtitle: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
  subHeader: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 8,
  },
  themeRow: {
    flexDirection: 'row',
    marginTop: 8,
  },
  themeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    marginRight: 6,
  },
  modelCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  modelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modelTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  rowInputs: {
    flexDirection: 'row',
  },
  integrationCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  integrationIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  integrationTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  integrationDesc: {
    fontSize: 11,
    marginTop: 3,
    lineHeight: 16,
  },
});
