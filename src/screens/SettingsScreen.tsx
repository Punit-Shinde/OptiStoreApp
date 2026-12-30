import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Switch } from 'react-native';
import { Text, TextInput } from '../components/ui/Text';
import { KeyboardAwareContainer } from '../components/common/KeyboardAwareContainer';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { BUSINESS_CONFIGS } from '../lib/businessConfig';
import { INDIAN_STATES } from '../lib/taxEngine';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { IconifyIcon } from '../components/ui/IconifyIcon';
import type { ThemeMode } from '../styles/global';
import { getDatabase } from '../lib/db';
import {
  executeSafeCloudBackup,
  exportDatabaseFile,
  configureGoogleSignIn,
  getGoogleConnectedEmail,
  restoreFromPickedFile,
  restoreLatestCloudBackup,
} from '../lib/backupEngine';
import { checkBackupHealth, type BackupHealthResult } from '../lib/watchdog';
import {
  type PaperWidth,
  type PrinterInterface,
  type RupeeSymbolMode,
  type PrinterConfig,
  generateTestReceipt,
  executePrintOrSpool,
} from '../lib/printerEngine';
import { FIXED } from '../styles/global';
import { useStyles } from '../styles/useStyles';

type SettingSectionKey =
  | 'theme'
  | 'business_model'
  | 'legal_profile'
  | 'hardware_printer'
  | 'database_cloud'
  | 'store_modules'
  | 'integrations';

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
    printerConfig,
    updatePrinterConfig,
    reloadFromDatabase,
    featureFlags,
    toggleFeatureFlag,
    language,
    setLanguage,
    t,
    colors,
  } = useAppStore();
  const { s } = useStyles();

  const primaryContrast = colors.onPrimary;

  // Accordion State
  const [expandedSection, setExpandedSection] = useState<SettingSectionKey | null>(null);

  const toggleSection = (section: SettingSectionKey) => {
    setExpandedSection((prev) => (prev === section ? null : section));
  };

  // Cloud Protection & Watchdog State
  const [backupHealth, setBackupHealth] = useState<BackupHealthResult>({
    isHealthy: true,
    lastBackupTime: null,
    hoursElapsed: 0,
  });
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  // Printer Local State
  const [paperWidth, setPaperWidth] = useState<PaperWidth>(printerConfig.paperWidth || '58mm');
  const [printerInterface, setPrinterInterface] = useState<PrinterInterface>(printerConfig.interfaceType || 'bluetooth');
  const [targetIdentifier, setTargetIdentifier] = useState<string>(printerConfig.targetIdentifier || '00:11:22:33:AA:BB');
  const [autoCut, setAutoCut] = useState<boolean>(printerConfig.autoCut ?? true);
  const [rupeeMode, setRupeeMode] = useState<RupeeSymbolMode>(printerConfig.rupeeSymbolMode || 'fallback_rs');
  const [feedLines, setFeedLines] = useState<number>(printerConfig.feedLines || 3);
  const [receiptPreviewText, setReceiptPreviewText] = useState<string | null>(null);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState<boolean>(false);

  // Business Profile Form State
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

  // Load health & Google account info
  const loadBackupStatus = async () => {
    try {
      configureGoogleSignIn();
      const db = await getDatabase();
      const health = await checkBackupHealth(db);
      setBackupHealth(health);

      const emailResult = await getGoogleConnectedEmail();
      if (emailResult) {
        setGoogleEmail(emailResult);
      }
    } catch (err) {
      console.warn('[SettingsScreen] Failed to load backup status:', err);
    }
  };

  useEffect(() => {
    loadBackupStatus();
  }, []);

  const handleSaveProfile = async () => {
    const selectedState = INDIAN_STATES.find((s) => s.code === stateCode);

    await updateBusinessProfile({
      tradeName: tradeName.trim(),
      legalName: legalName.trim(),
      gstin: gstin.trim().toUpperCase(),
      pan: pan.trim().toUpperCase(),
      stateCode: stateCode.trim(),
      stateName: selectedState ? selectedState.name : 'State',
      address: address.trim(),
      phone: phone.trim(),
      email: email.trim(),
      bankName: bankName.trim(),
      bankAccountNumber: bankAccountNumber.trim(),
      bankIfsc: bankIfsc.trim().toUpperCase(),
      upiId: upiId.trim(),
    });

    Alert.alert(
      'Profile Saved',
      'Business GST and store profile updated successfully.\n(Past invoice records retain their point-in-time snapshots per CGST Rule 46).'
    );
  };

  const handleSavePrinterConfig = async () => {
    const colWidth = paperWidth === '58mm' ? 32 : 48;
    await updatePrinterConfig({
      paperWidth,
      columnWidth: colWidth,
      interfaceType: printerInterface,
      targetIdentifier: targetIdentifier.trim(),
      autoCut,
      rupeeSymbolMode: rupeeMode,
      feedLines,
    });
    Alert.alert('Printer Config Saved', `Hardware preferences updated for ${paperWidth} (${colWidth} columns).`);
  };

  const handlePrintTestReceipt = async () => {
    const activeCfg: PrinterConfig = {
      paperWidth,
      columnWidth: paperWidth === '58mm' ? 32 : 48,
      interfaceType: printerInterface,
      targetIdentifier: targetIdentifier.trim(),
      autoCut,
      rupeeSymbolMode: rupeeMode,
      feedLines,
    };

    const receipt = generateTestReceipt(businessProfile, activeCfg);
    setReceiptPreviewText(receipt);
    setIsPreviewModalOpen(true);
  };

  const handleDispatchPrint = async () => {
    if (!receiptPreviewText) return;
    const activeCfg: PrinterConfig = {
      paperWidth,
      columnWidth: paperWidth === '58mm' ? 32 : 48,
      interfaceType: printerInterface,
      targetIdentifier: targetIdentifier.trim(),
      autoCut,
      rupeeSymbolMode: rupeeMode,
      feedLines,
    };
    setIsPreviewModalOpen(false);
    await executePrintOrSpool(receiptPreviewText, activeCfg);
  };

  const handleLoadSampleData = () => {
    Alert.alert(
      'Load Sample Data',
      `This replaces your current products, customers, suppliers, bills and Khata with sample data for ${BUSINESS_CONFIGS[businessType].title}. This cannot be undone. Continue?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Load Sample Data',
          style: 'destructive',
          onPress: async () => {
            try {
              await loadSampleDataForModel(businessType);
              Alert.alert('Data Loaded', `Sample data for ${BUSINESS_CONFIGS[businessType].title} is ready.`);
            } catch (err: any) {
              Alert.alert('Sample Data Not Loaded', err?.message || 'Nothing was changed. Please try again.');
            }
          },
        },
      ]
    );
  };

  const handleClearData = () => {
    Alert.alert(
      'Clear All Local Data',
      'This will safely wipe all products, suppliers, customers, invoices, cash shifts, staff rosters, and sequence numbers. Schema migrations remain intact. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Data',
          style: 'destructive',
          onPress: async () => {
            try {
              await clearAllData();
              await loadBackupStatus();
              Alert.alert('Storage Cleared', 'All store records on this phone have been removed.');
            } catch (err: any) {
              Alert.alert('Data Not Cleared', err?.message || 'Nothing was removed. Please try again.');
            }
          },
        },
      ]
    );
  };

  const handleCloudBackup = async () => {
    setIsBackingUp(true);
    try {
      const db = await getDatabase();
      const result = await executeSafeCloudBackup(db);
      await loadBackupStatus();
      Alert.alert(
        'Cloud Backup Successful',
        `Safely uploaded ${result.fileName} (${Math.round(result.sizeBytes / 1024)} KB) to Google Drive.`
      );
    } catch (err: any) {
      console.error('[SettingsScreen] Backup failed:', err);
      Alert.alert('Backup Notice', err?.message || 'Could not complete Google Drive backup.');
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleRestore = (source: 'drive' | 'file') => {
    Alert.alert(
      'Restore Backup',
      'This replaces everything in the app now with the data in the backup. Product and receipt photos are not part of backups. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          style: 'destructive',
          onPress: async () => {
            setIsRestoring(true);
            try {
              const db = await getDatabase();
              let when = '';
              if (source === 'drive') {
                when = ` from ${(await restoreLatestCloudBackup(db)).toLocaleString('en-IN')}`;
              } else if (!(await restoreFromPickedFile(db))) {
                return;
              }
              await reloadFromDatabase();
              Alert.alert('Backup Restored', `Your store data${when} is back.`);
            } catch (err: any) {
              console.error('[SettingsScreen] Restore failed:', err);
              Alert.alert('Backup Not Restored', err?.message || 'Your current data was not changed.');
            } finally {
              setIsRestoring(false);
            }
          },
        },
      ]
    );
  };

  const handleExportDb = async () => {
    setIsExporting(true);
    try {
      const db = await getDatabase();
      await exportDatabaseFile(db);
    } catch (err: any) {
      console.error('[SettingsScreen] Export failed:', err);
      Alert.alert('Export Failed', err?.message || 'Could not export database file.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <KeyboardAwareContainer
      style={{ ...styles.container, backgroundColor: colors.background }}
      contentContainerStyle={styles.scrollContent}
    >
      <Text style={[styles.title, { color: colors.text }]}>Settings & Hardware</Text>

      {/* 1. Hardware & Bluetooth ESC/POS Thermal Printer Accordion Card */}
      <Card style={styles.sectionCard}>
        <TouchableOpacity
          style={styles.accordionHeader}
          onPress={() => toggleSection('hardware_printer')}
          activeOpacity={0.7}
        >
          <View style={[styles.accordionIconWrap, { backgroundColor: colors.surfaceElevated }]}>
            <IconifyIcon name="lucide:printer" size={18} color={colors.text} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.accordionTitle, { color: colors.text }]}>Hardware & Thermal Printer</Text>
            <Text style={[styles.accordionSubtitle, { color: colors.textSecondary }]}>
              {paperWidth} ({paperWidth === '58mm' ? '32' : '48'} cols) • {printerInterface.toUpperCase()}
            </Text>
          </View>
          <IconifyIcon
            name={expandedSection === 'hardware_printer' ? 'lucide:chevron-up' : 'lucide:chevron-down'}
            size={18}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        {expandedSection === 'hardware_printer' && (
          <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
            <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
              OptiStore formats the receipt, then hands it to a printer app on your phone, which does the printing. Choose your paper width here.
            </Text>

            {/* Paper Width & Column Pitch */}
            <Text style={[styles.subHeader, { color: colors.text }]}>Paper Width & Character Pitch</Text>
            <View style={styles.pillRow}>
              {[
                { id: '58mm' as PaperWidth, label: '58mm (32 Columns)', desc: 'Mobile POS / Bluetooth' },
                { id: '80mm' as PaperWidth, label: '80mm (48 Columns)', desc: 'Standard Counter Thermal' },
              ].map((p) => {
                const isSelected = paperWidth === p.id;
                return (
                  <TouchableOpacity
                    key={p.id}
                    style={[
                      styles.pillBtn,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.surfaceElevated,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setPaperWidth(p.id)}
                  >
                    <Text style={[styles.pillBtnText, { color: isSelected ? primaryContrast : colors.text }]}>
                      {p.label}
                    </Text>
                    <Text style={{ fontSize: 10, color: isSelected ? primaryContrast : colors.textSecondary, marginTop: 2 }}>
                      {p.desc}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Connection Interface */}
            <Text style={[styles.subHeader, { color: colors.text, marginTop: 14 }]}>Connection Interface</Text>
            <View style={styles.pillRow}>
              {[
                { id: 'bluetooth' as PrinterInterface, label: 'Bluetooth', icon: 'lucide:bluetooth' as const },
                { id: 'network' as PrinterInterface, label: 'Network / LAN', icon: 'lucide:wifi' as const },
                { id: 'usb' as PrinterInterface, label: 'USB OTG', icon: 'lucide:usb' as const },
              ].map((iface) => {
                const isSelected = printerInterface === iface.id;
                return (
                  <TouchableOpacity
                    key={iface.id}
                    style={[
                      styles.pillBtn,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.surfaceElevated,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setPrinterInterface(iface.id)}
                  >
                    <IconifyIcon name={iface.icon} size={14} color={isSelected ? primaryContrast : colors.text} />
                    <Text style={[styles.pillBtnText, { color: isSelected ? primaryContrast : colors.text, marginTop: 3 }]}>
                      {iface.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Target Identifier Input */}
            <Text style={[styles.subHeader, { color: colors.text, marginTop: 14 }]}>
              {printerInterface === 'bluetooth'
                ? 'Target Device Bluetooth MAC'
                : printerInterface === 'network'
                ? 'Printer IP Address'
                : 'USB Device Identifier'}
            </Text>
            <View style={[styles.monoInputWrap, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
              <TextInput
                value={targetIdentifier}
                onChangeText={setTargetIdentifier}
                placeholder={printerInterface === 'bluetooth' ? '00:11:22:33:AA:BB' : '192.168.1.100'}
                placeholderTextColor={colors.textTertiary}
                autoCapitalize="characters"
                style={[styles.monoInput, { color: colors.text }]}
              />
            </View>

            {/* Rupee Symbol & Formatting Toggles */}
            <Text style={[styles.subHeader, { color: colors.text, marginTop: 14 }]}>Print Formatting & Codepage</Text>
            <View style={styles.pillRow}>
              {[
                { id: 'fallback_rs' as RupeeSymbolMode, label: "ASCII 'Rs.' (Recommended)", desc: 'Prevents corrupted glyphs' },
                { id: 'wpc1252' as RupeeSymbolMode, label: "Unicode '₹' (WPC1252)", desc: 'Requires modern printhead' },
              ].map((rm) => {
                const isSelected = rupeeMode === rm.id;
                return (
                  <TouchableOpacity
                    key={rm.id}
                    style={[
                      styles.pillBtn,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.surfaceElevated,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setRupeeMode(rm.id)}
                  >
                    <Text style={[styles.pillBtnText, { color: isSelected ? primaryContrast : colors.text }]}>
                      {rm.label}
                    </Text>
                    <Text style={{ fontSize: 10, color: isSelected ? primaryContrast : colors.textSecondary, marginTop: 2 }}>
                      {rm.desc}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Hardware Switches */}
            <View style={[styles.switchRow, { borderBottomColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>Auto-Cut Paper (GS V 66 0)</Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  Send automated paper-cutter knife command at conclusion of bill.
                </Text>
              </View>
              <Switch
                value={autoCut}
                onValueChange={setAutoCut}
                thumbColor={autoCut ? colors.primary : colors.textTertiary}
                trackColor={{ false: colors.border, true: colors.primaryLight }}
              />
            </View>

            {/* Feed lines stepper */}
            <View style={[styles.switchRow, { borderBottomColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>Receipt Tear Feed Margin</Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  Blank lines fed past cutter: {feedLines} lines
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TouchableOpacity
                  style={[styles.stepBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                  onPress={() => setFeedLines((f) => Math.max(1, f - 1))}
                >
                  <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>-</Text>
                </TouchableOpacity>
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, minWidth: 20, textAlign: 'center' }}>
                  {feedLines}
                </Text>
                <TouchableOpacity
                  style={[styles.stepBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                  onPress={() => setFeedLines((f) => Math.min(6, f + 1))}
                >
                  <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>+</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Actions */}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <Button
                title="Print Test Receipt"
                icon={<IconifyIcon name="lucide:printer" size={15} color={colors.text} />}
                variant="outline"
                onPress={handlePrintTestReceipt}
                style={{ flex: 1 }}
              />
              <Button
                title="Save Printer Settings"
                variant="primary"
                onPress={handleSavePrinterConfig}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        )}
      </Card>

      {/* 2. Legal Business & GST Profile Accordion Card */}
      <Card style={styles.sectionCard}>
        <TouchableOpacity
          style={styles.accordionHeader}
          onPress={() => toggleSection('legal_profile')}
          activeOpacity={0.7}
        >
          <View style={[styles.accordionIconWrap, { backgroundColor: colors.surfaceElevated }]}>
            <IconifyIcon name="lucide:receipt" size={18} color={colors.text} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.accordionTitle, { color: colors.text }]}>Legal Business & GST Profile</Text>
            <Text style={[styles.accordionSubtitle, { color: colors.textSecondary }]}>
              {tradeName || 'GSTIN & Store Details'}
            </Text>
          </View>
          <IconifyIcon
            name={expandedSection === 'legal_profile' ? 'lucide:chevron-up' : 'lucide:chevron-down'}
            size={18}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        {expandedSection === 'legal_profile' && (
          <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
            <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
              Statutory seller credentials under CGST Rule 46. Past invoices preserve historical snapshots upon edit.
            </Text>

            <Input label="Store / Trade Name" value={tradeName} onChangeText={setTradeName} />
            <Input label="Legal Company Name" value={legalName} onChangeText={setLegalName} />

            {/* Monospace GSTIN */}
            <View style={styles.fieldWrap}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Store GSTIN (15 Digits)</Text>
              <View style={[styles.monoInputWrap, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
                <TextInput
                  value={gstin}
                  onChangeText={setGstin}
                  autoCapitalize="characters"
                  placeholder="27AAAAA0000A1Z5"
                  placeholderTextColor={colors.textTertiary}
                  style={[styles.monoInput, { color: colors.text }]}
                />
              </View>
            </View>

            {/* Monospace PAN */}
            <View style={styles.fieldWrap}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>PAN Number</Text>
              <View style={[styles.monoInputWrap, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
                <TextInput
                  value={pan}
                  onChangeText={setPan}
                  autoCapitalize="characters"
                  placeholder="AAAAA0000A"
                  placeholderTextColor={colors.textTertiary}
                  style={[styles.monoInput, { color: colors.text }]}
                />
              </View>
            </View>

            <View style={styles.rowInputs}>
              <Input
                label="State Code"
                value={stateCode}
                onChangeText={setStateCode}
                keyboardType="numeric"
                containerStyle={{ flex: 1, marginRight: 6 }}
              />
              <Input
                label="Support Phone"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                containerStyle={{ flex: 1, marginLeft: 6 }}
              />
            </View>

            <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
            <Input label="Billing Address" value={address} onChangeText={setAddress} multiline numberOfLines={2} />

            <Text style={[styles.subHeader, { color: colors.text, marginTop: 12 }]}>Settlement Bank & UPI Details</Text>
            <Input label="Bank Name" value={bankName} onChangeText={setBankName} placeholder="HDFC Bank" />
            <Input label="Account Number" value={bankAccountNumber} onChangeText={setBankAccountNumber} keyboardType="numeric" />

            {/* Monospace IFSC */}
            <View style={styles.fieldWrap}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Bank IFSC Code</Text>
              <View style={[styles.monoInputWrap, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
                <TextInput
                  value={bankIfsc}
                  onChangeText={setBankIfsc}
                  autoCapitalize="characters"
                  placeholder="HDFC0001234"
                  placeholderTextColor={colors.textTertiary}
                  style={[styles.monoInput, { color: colors.text }]}
                />
              </View>
            </View>

            {/* Monospace UPI ID */}
            <View style={styles.fieldWrap}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Primary UPI VPA / QR ID</Text>
              <View style={[styles.monoInputWrap, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
                <TextInput
                  value={upiId}
                  onChangeText={setUpiId}
                  autoCapitalize="none"
                  placeholder="store@upi"
                  placeholderTextColor={colors.textTertiary}
                  style={[styles.monoInput, { color: colors.text }]}
                />
              </View>
            </View>

            <Button title="Save Profile Settings" onPress={handleSaveProfile} style={{ marginTop: 14 }} />
          </View>
        )}
      </Card>

      {/* 2.5. Dedicated App Language / Bhasha Selector Card */}
      <View style={[styles.card, { backgroundColor: colors.card }]}>
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            {t.settings.languageSection}
          </Text>
          <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
            {t.settings.languageSubtitle}
          </Text>
        </View>

        <View style={[styles.segmentedRow, { borderColor: colors.border }]}>
          <TouchableOpacity
            style={[styles.segmentBtn, language === 'en_simple' && { backgroundColor: colors.primary }]}
            onPress={() => setLanguage('en_simple')}
            activeOpacity={0.8}
          >
            <Text style={[styles.segmentText, { color: language === 'en_simple' ? primaryContrast : colors.textSecondary }]}>
              {t.settings.englishSimple}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.segmentBtn, language === 'hinglish' && { backgroundColor: colors.primary }]}
            onPress={() => setLanguage('hinglish')}
            activeOpacity={0.8}
          >
            <Text style={[styles.segmentText, { color: language === 'hinglish' ? primaryContrast : colors.textSecondary }]}>
              {t.settings.hinglish}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 3. Business Operational Model Accordion Card */}
      <Card style={styles.sectionCard}>
        <TouchableOpacity
          style={styles.accordionHeader}
          onPress={() => toggleSection('business_model')}
          activeOpacity={0.7}
        >
          <View style={[styles.accordionIconWrap, { backgroundColor: colors.surfaceElevated }]}>
            <IconifyIcon name="lucide:store" size={18} color={colors.text} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.accordionTitle, { color: colors.text }]}>Business Operational Model</Text>
            <Text style={[styles.accordionSubtitle, { color: colors.textSecondary }]}>
              {BUSINESS_CONFIGS[businessType]?.title || 'Select model'}
            </Text>
          </View>
          <IconifyIcon
            name={expandedSection === 'business_model' ? 'lucide:chevron-up' : 'lucide:chevron-down'}
            size={18}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        {expandedSection === 'business_model' && (
          <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
            <Text style={[styles.sectionSubtitle, { color: colors.textSecondary, marginBottom: 12 }]}>
              Select your business vertical to adjust inventory tabs, dual-pricing slabs, and automated raw material deduction.
            </Text>

            {Object.values(BUSINESS_CONFIGS).map((cfg) => {
              const isSelected = businessType === cfg.id;

              return (
                <TouchableOpacity
                  key={cfg.id}
                  style={[
                    styles.modelCard,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: isSelected ? colors.primary : colors.border,
                      borderWidth: isSelected ? 2 : 1,
                    },
                  ]}
                  onPress={() => setBusinessType(cfg.id)}
                >
                  <View style={styles.modelHeader}>
                    <Text style={[styles.modelTitle, { color: colors.text }]}>
                      {cfg.title}
                    </Text>
                    {isSelected && <Badge label="Active Model" variant="primary" />}
                  </View>
                  <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 4 }}>
                    {cfg.showBOMBuilder ? '• BOM Recipe Assemblies ' : '• Direct Stock '}
                    {cfg.showDualPricingInputs ? '• Retail & Wholesale Pricing ' : '• Flat Retail Pricing '}
                    {cfg.deductRawMaterialsOnSale ? '• Auto-deduct Raw Material ' : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </Card>

      {/* 4. Appearance & Theme Accordion Card */}
      <Card style={styles.sectionCard}>
        <TouchableOpacity
          style={styles.accordionHeader}
          onPress={() => toggleSection('theme')}
          activeOpacity={0.7}
        >
          <View style={[styles.accordionIconWrap, { backgroundColor: colors.surfaceElevated }]}>
            <IconifyIcon name="lucide:sun" size={18} color={colors.text} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.accordionTitle, { color: colors.text }]}>Appearance & Theme</Text>
            <Text style={[styles.accordionSubtitle, { color: colors.textSecondary }]}>
              Current: {themeMode === 'light' ? 'Light' : themeMode === 'dark' ? 'Dark' : 'System Default'}
            </Text>
          </View>
          <IconifyIcon
            name={expandedSection === 'theme' ? 'lucide:chevron-up' : 'lucide:chevron-down'}
            size={18}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        {expandedSection === 'theme' && (
          <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
            <View style={styles.themeRow}>
              {[
                { id: 'light' as ThemeMode, label: 'Light', icon: 'lucide:sun' as const },
                { id: 'dark' as ThemeMode, label: 'Dark', icon: 'lucide:moon' as const },
                { id: 'system' as ThemeMode, label: 'System', icon: 'lucide:laptop' as const },
              ].map((t) => {
                const isActive = themeMode === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    style={[
                      styles.themeBtn,
                      {
                        backgroundColor: isActive ? colors.primary : colors.surfaceElevated,
                        borderColor: isActive ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setThemeMode(t.id)}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <IconifyIcon
                        name={t.icon}
                        size={14}
                        color={isActive ? primaryContrast : colors.text}
                      />
                      <Text
                        style={{
                          color: isActive ? primaryContrast : colors.text,
                          fontWeight: '700',
                          fontSize: 12,
                        }}
                      >
                        {t.label}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}
      </Card>

      {/* 4b. Store Modules & Capabilities Accordion Card */}
      <Card style={styles.sectionCard}>
        <TouchableOpacity
          style={styles.accordionHeader}
          onPress={() => toggleSection('store_modules')}
          activeOpacity={0.7}
        >
          <View style={[styles.accordionIconWrap, { backgroundColor: colors.surfaceElevated }]}>
            <IconifyIcon name="lucide:toggle-right" size={18} color={colors.text} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.accordionTitle, { color: colors.text }]}>Store Modules & Capabilities</Text>
            <Text style={[styles.accordionSubtitle, { color: colors.textSecondary }]}>
              Enable or disable advanced workflows
            </Text>
          </View>
          <IconifyIcon
            name={expandedSection === 'store_modules' ? 'lucide:chevron-up' : 'lucide:chevron-down'}
            size={18}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        {expandedSection === 'store_modules' && (
          <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
            <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
              Enable or disable advanced workflows to simplify your interface.
            </Text>

            {[
              {
                key: 'enableCashRegister' as const,
                label: 'Cash Register Till',
                desc: 'Track cash drawer float, denominations, and shift audits.',
                icon: 'lucide:wallet' as const,
              },
              {
                key: 'enableInventoryBOM' as const,
                label: 'Bill of Materials (BOM)',
                desc: 'Multi-item recipes, raw materials, and batch assembly.',
                icon: 'lucide:layers' as const,
              },
              {
                key: 'enableKhataCRM' as const,
                label: 'Customer & Supplier Khata',
                desc: 'Credit limits, receivables, payables, and ledgers.',
                icon: 'lucide:users' as const,
              },
              {
                key: 'enableStaffPayroll' as const,
                label: 'Staff Attendance & Payroll',
                desc: 'Daily attendance rosters and pro-rated wage payouts.',
                icon: 'lucide:user' as const,
              },
              {
                key: 'enableGSTEngine' as const,
                label: 'GST & HSN Tax Engine',
                desc: 'Statutory GSTR-1 HSN reporting and ITC deduction.',
                icon: 'lucide:receipt' as const,
              },
            ].map((toggle) => (
              <View
                key={toggle.key}
                style={[
                  styles.moduleToggleRow,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <View style={[styles.moduleToggleIcon, { backgroundColor: colors.surface }]}>
                  <IconifyIcon name={toggle.icon} size={16} color={colors.text} />
                </View>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[styles.switchLabel, { color: colors.text }]}>{toggle.label}</Text>
                  <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>{toggle.desc}</Text>
                </View>
                <Switch
                  value={featureFlags[toggle.key]}
                  onValueChange={(val) => toggleFeatureFlag(toggle.key, val)}
                  thumbColor={featureFlags[toggle.key] ? colors.primary : colors.textTertiary}
                  trackColor={{ false: colors.border, true: colors.primaryLight }}
                />
              </View>
            ))}
          </View>
        )}
      </Card>

      {/* 5. Database & Cloud Protection Accordion Card */}
      <Card style={styles.sectionCard}>
        <TouchableOpacity
          style={styles.accordionHeader}
          onPress={() => toggleSection('database_cloud')}
          activeOpacity={0.7}
        >
          <View style={[styles.accordionIconWrap, { backgroundColor: colors.surfaceElevated }]}>
            <IconifyIcon name="lucide:shield" size={18} color={colors.text} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.accordionTitle, { color: colors.text }]}>Data & Cloud Backup</Text>
            <Text style={[styles.accordionSubtitle, { color: colors.textSecondary }]}>
              {backupHealth.hoursElapsed === Infinity
                ? 'No backup recorded yet'
                : `Last backup ${backupHealth.hoursElapsed}h ago`}
            </Text>
            <Badge
              label={backupHealth.isHealthy ? 'Protected' : 'Backup Overdue'}
              variant={backupHealth.isHealthy ? 'success' : 'danger'}
              style={{ marginTop: 6 }}
            />
          </View>
          <IconifyIcon
            name={expandedSection === 'database_cloud' ? 'lucide:chevron-up' : 'lucide:chevron-down'}
            size={18}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        {expandedSection === 'database_cloud' && (
          <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
            <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
              Back up your store data to Google Drive (last 7 days are kept), or export a copy to share or save.
            </Text>

            {/* Google Account Info Card */}
            <View style={[styles.modelCard, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, marginBottom: 12 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <IconifyIcon name="logos:google-icon" size={18} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                    Google Drive Backup
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 1 }}>
                    {googleEmail ? `Connected as ${googleEmail}` : 'Signs in on backup request'}
                  </Text>
                </View>
              </View>
            </View>

            <View style={{ gap: 10 }}>
              <Button
                title={isBackingUp ? 'Uploading Backup...' : 'Backup Now to Google Drive'}
                icon={<IconifyIcon name="lucide:cloud" size={16} color={primaryContrast} />}
                variant="primary"
                disabled={isBackingUp}
                onPress={handleCloudBackup}
              />

              <Button
                title={isExporting ? 'Preparing Backup File...' : 'Export / Share Backup File'}
                icon={<IconifyIcon name="lucide:share-2" size={16} color={colors.text} />}
                variant="outline"
                disabled={isExporting}
                onPress={handleExportDb}
              />

              <Button
                title={isRestoring ? 'Restoring...' : 'Restore Latest from Google Drive'}
                variant="outline"
                disabled={isRestoring}
                onPress={() => handleRestore('drive')}
              />

              <Button
                title="Restore from Backup File"
                variant="outline"
                disabled={isRestoring}
                onPress={() => handleRestore('file')}
              />
            </View>

            <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 14 }} />

            <Text style={[styles.sectionTitle, { color: colors.text, fontSize: 14 }]}>Sample Data & Reset</Text>
            <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
              Seed business demo catalogs or wipe local records.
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
          </View>
        )}
      </Card>

      {/* 6. Integrations Hub Accordion Card */}
      <Card style={styles.sectionCard}>
        <TouchableOpacity
          style={styles.accordionHeader}
          onPress={() => toggleSection('integrations')}
          activeOpacity={0.7}
        >
          <View style={[styles.accordionIconWrap, { backgroundColor: colors.surfaceElevated }]}>
            <IconifyIcon name="lucide:link" size={18} color={colors.text} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.accordionTitle, { color: colors.text }]}>Integrations Hub</Text>
            <Text style={[styles.accordionSubtitle, { color: colors.textSecondary }]}>
              UPI, WhatsApp, Gateways & Accounting
            </Text>
          </View>
          <IconifyIcon
            name={expandedSection === 'integrations' ? 'lucide:chevron-up' : 'lucide:chevron-down'}
            size={18}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        {expandedSection === 'integrations' && (
          <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
            <Text style={[styles.sectionSubtitle, { color: colors.textSecondary, marginBottom: 10 }]}>
              UPI QR works once you add your UPI ID in the GST profile above. The others are planned.
            </Text>

            {[
              {
                icon: 'lucide:qr-code' as const,
                title: 'UPI Dynamic QR Payments',
                desc: 'Generate real-time UPI QR codes for instant checkout payments.',
                connected: !!businessProfile.upiId,
              },
              {
                icon: 'lucide:message-square' as const,
                title: 'WhatsApp Business API',
                desc: 'Send invoices and order confirmations via WhatsApp.',
                connected: false,
              },
              {
                icon: 'lucide:credit-card' as const,
                title: 'Razorpay / Stripe Gateway',
                desc: 'Accept online card and UPI payments through payment gateway.',
                connected: false,
              },
              {
                icon: 'lucide:layers' as const,
                title: 'Tally / Zoho Books Export',
                desc: 'Export invoices and ledger data as JSON or CSV for accounting.',
                connected: false,
              },
            ].map((integration, i) => (
              <View
                key={i}
                style={[styles.integrationCard, { backgroundColor: colors.surfaceElevated }]}
              >
                <View style={[styles.integrationIcon, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]}>
                  <IconifyIcon name={integration.icon} size={18} color={colors.text} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={[styles.integrationTitle, { color: colors.text }]}>{integration.title}</Text>
                    <Badge
                      label={integration.connected ? 'Connected' : i === 0 ? 'Add UPI ID' : 'Not Available Yet'}
                      variant={integration.connected ? 'success' : 'neutral'}
                    />
                  </View>
                  <Text style={[styles.integrationDesc, { color: colors.textSecondary }]}>{integration.desc}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </Card>

      {/* Test Receipt Preview Modal */}
      <Modal
        visible={isPreviewModalOpen}
        title={`Receipt Preview [${paperWidth}]`}
        onClose={() => setIsPreviewModalOpen(false)}
      >
        <ScrollView style={styles.previewScroll} showsVerticalScrollIndicator={true}>
          <View style={[styles.receiptPaper, s.receiptPaper]}>
            <Text style={styles.receiptMonoText}>{receiptPreviewText}</Text>
          </View>
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <Button
            title="Close"
            variant="outline"
            onPress={() => setIsPreviewModalOpen(false)}
            style={{ flex: 1 }}
          />
          <Button
            title="Send to Printer App"
            icon={<IconifyIcon name="lucide:printer" size={15} color={primaryContrast} />}
            variant="primary"
            onPress={handleDispatchPrint}
            style={{ flex: 1 }}
          />
        </View>
      </Modal>
    </KeyboardAwareContainer>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 90,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 16,
  },
  sectionCard: {
    padding: 0,
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden',
  },
  card: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  cardSubtitle: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 18,
  },
  segmentedRow: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 6,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  accordionIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accordionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  accordionSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  accordionBody: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  sectionSubtitle: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
  subHeader: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  pillBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  pillBtnText: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  monoInputWrap: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
  },
  monoInput: {
    fontSize: 13,
    fontFamily: 'monospace',
    letterSpacing: 1.1,
    padding: 0,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  switchDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldWrap: {
    marginBottom: 10,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  modelCard: {
    padding: 12,
    borderRadius: 12,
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
    marginBottom: 8,
  },
  integrationIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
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
  previewScroll: {
    maxHeight: 380,
  },
  receiptPaper: {
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
  },
  receiptMonoText: {
    fontFamily: 'monospace',
    fontSize: 11,
    lineHeight: 15,
    color: FIXED.ink,
  },
  moduleToggleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  moduleToggleIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});
