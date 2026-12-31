import React, { useState, useEffect } from 'react';
import { Platform, View, TouchableOpacity, Switch, Pressable } from 'react-native';
import { Text } from '../components/ui/Text';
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
import { ModelManager } from '../components/ModelManager';
import { deviceCannotRunAi, isOnDeviceAiSupported } from '../lib/LiteRTLM';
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
import { useStyles } from '../styles/useStyles';
import { settingsStyles as styles } from '../styles/screens';

type SettingSectionKey =
  | 'theme'
  | 'language'
  | 'business_model'
  | 'legal_profile'
  | 'hardware_printer'
  | 'database_cloud'
  | 'store_modules'
  | 'local_ai'
  | 'integrations';

/** Empty when Local AI can run here */
const LOCAL_AI_PROBLEM = isOnDeviceAiSupported()
  ? ''
  : deviceCannotRunAi
  ? 'This phone cannot run it'
  : Platform.OS === 'ios'
  ? 'Only on Android phones'
  : 'Needs the Android app';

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

  // Accordion State
  const [expandedSection, setExpandedSection] = useState<SettingSectionKey | null>(null);
  const [modelsVisible, setModelsVisible] = useState(false);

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
      style={[styles.container, s.fillCanvas]}
      contentContainerStyle={styles.scrollContent}
    >
      <Text style={[styles.title, s.text]}>Settings & Hardware</Text>

      {/* 1. Hardware & Bluetooth ESC/POS Thermal Printer Accordion Card */}
      <Card style={styles.sectionCard}>
        <TouchableOpacity
          style={styles.accordionHeader}
          onPress={() => toggleSection('hardware_printer')}
          activeOpacity={0.7}
        >
          <View style={[styles.accordionIconWrap, s.fillElevated]}>
            <IconifyIcon name="lucide:printer" size={18} color={colors.text} />
          </View>
          <View style={[s.fill, s.ml12]}>
            <Text style={[styles.accordionTitle, s.text]}>Hardware & Thermal Printer</Text>
            <Text style={[styles.accordionSubtitle, s.textMuted]}>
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
          <View style={[styles.accordionBody, s.lineTop]}>
            <Text style={[styles.sectionSubtitle, s.textMuted]}>
              OptiStore sends formatted bills to your phone&apos;s thermal printer app. Match your paper roll width below.
            </Text>

            {/* Paper Width & Column Pitch */}
            <Text style={[styles.subHeader, s.text]}>Paper Width & Character Pitch</Text>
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
                      isSelected ? s.fillSelected : [s.fillElevated, s.line],
                    ]}
                    onPress={() => setPaperWidth(p.id)}
                  >
                    <Text style={[styles.pillBtnText, isSelected ? s.textSelected : s.text]}>
                      {p.label}
                    </Text>
                    <Text style={[s.size11, isSelected ? s.textSelected : s.textMuted, s.mt2]}>
                      {p.desc}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Connection Interface */}
            <Text style={[styles.subHeader, s.text, s.mt14]}>Connection Interface</Text>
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
                      isSelected ? s.fillSelected : [s.fillElevated, s.line],
                    ]}
                    onPress={() => setPrinterInterface(iface.id)}
                  >
                    <IconifyIcon name={iface.icon} size={14} color={isSelected ? colors.primary : colors.text} />
                    <Text style={[styles.pillBtnText, isSelected ? s.textSelected : s.text, s.mt3]}>
                      {iface.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Target Identifier Input */}
            <Input
              label={
                printerInterface === 'bluetooth'
                  ? 'Target Device Bluetooth MAC'
                  : printerInterface === 'network'
                  ? 'Printer IP Address'
                  : 'USB Device Identifier'
              }
              value={targetIdentifier}
              onChangeText={setTargetIdentifier}
              placeholder={printerInterface === 'bluetooth' ? '00:11:22:33:AA:BB' : '192.168.1.100'}
              autoCapitalize="characters"
              style={s.mono}
              containerStyle={s.mt12}
            />

            {/* Rupee Symbol & Formatting Toggles */}
            <Text style={[styles.subHeader, s.text, s.mt14]}>Print Formatting & Codepage</Text>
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
                      isSelected ? s.fillSelected : [s.fillElevated, s.line],
                    ]}
                    onPress={() => setRupeeMode(rm.id)}
                  >
                    <Text style={[styles.pillBtnText, isSelected ? s.textSelected : s.text]}>
                      {rm.label}
                    </Text>
                    <Text style={[s.size11, isSelected ? s.textSelected : s.textMuted, s.mt2]}>
                      {rm.desc}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Hardware Switches */}
            <Pressable style={[styles.switchRow, s.lineBottom]} onPress={() => setAutoCut((v) => !v)}>
              <View style={s.fill}>
                <Text style={[styles.switchLabel, s.text]}>Auto-Cut Paper (GS V 66 0)</Text>
                <Text style={[styles.switchDesc, s.textMuted]}>
                  Send automated paper-cutter knife command at conclusion of bill.
                </Text>
              </View>
              <Switch
                value={autoCut}
                onValueChange={setAutoCut}
                thumbColor={autoCut ? colors.primary : colors.textTertiary}
                trackColor={{ false: colors.border, true: colors.primaryLight }}
              />
            </Pressable>

            {/* Feed lines stepper */}
            <View style={[styles.switchRow, s.lineBottom]}>
              <View style={s.fill}>
                <Text style={[styles.switchLabel, s.text]}>Receipt Tear Feed Margin</Text>
                <Text style={[styles.switchDesc, s.textMuted]}>
                  Blank lines fed past cutter: {feedLines} lines
                </Text>
              </View>
              <View style={[s.row, s.gap8]}>
                <TouchableOpacity
                  style={[styles.stepBtn, s.fillElevated, s.line]}
                  onPress={() => setFeedLines((f) => Math.max(1, f - 1))}
                >
                  <Text style={[s.size16, s.weight700, s.text]}>-</Text>
                </TouchableOpacity>
                <Text style={[s.size14, s.weight700, s.text, s.minW20, s.textCentre]}>
                  {feedLines}
                </Text>
                <TouchableOpacity
                  style={[styles.stepBtn, s.fillElevated, s.line]}
                  onPress={() => setFeedLines((f) => Math.min(6, f + 1))}
                >
                  <Text style={[s.size16, s.weight700, s.text]}>+</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Actions */}
            <View style={[s.horizontal, s.gap10, s.mt16]}>
              <Button
                title="Print Test Receipt"
                icon={<IconifyIcon name="lucide:printer" size={15} color={colors.text} />}
                variant="outline"
                onPress={handlePrintTestReceipt}
                style={s.fill}
              />
              <Button
                title="Save Printer Settings"
                variant="primary"
                onPress={handleSavePrinterConfig}
                style={s.fill}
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
          <View style={[styles.accordionIconWrap, s.fillElevated]}>
            <IconifyIcon name="lucide:receipt" size={18} color={colors.text} />
          </View>
          <View style={[s.fill, s.ml12]}>
            <Text style={[styles.accordionTitle, s.text]}>Legal Business & GST Profile</Text>
            <Text style={[styles.accordionSubtitle, s.textMuted]}>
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
          <View style={[styles.accordionBody, s.lineTop]}>
            <Text style={[styles.sectionSubtitle, s.textMuted]}>
              These details print on your GST bills. Bills you already made keep the old details.
            </Text>

            <Input label="Store / Trade Name" value={tradeName} onChangeText={setTradeName} />
            <Input label="Legal Company Name" value={legalName} onChangeText={setLegalName} />

            <Input
              label="Store GSTIN (15 Digits)"
              value={gstin}
              onChangeText={setGstin}
              autoCapitalize="characters"
              placeholder="27AAAAA0000A1Z5"
              style={s.mono}
            />

            <Input
              label="PAN Number"
              value={pan}
              onChangeText={setPan}
              autoCapitalize="characters"
              placeholder="AAAAA0000A"
              style={s.mono}
            />

            <View style={styles.rowInputs}>
              <Input
                label="State Code"
                value={stateCode}
                onChangeText={setStateCode}
                keyboardType="numeric"
                containerStyle={[s.fill, s.mr6]}
              />
              <Input
                label="Support Phone"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                containerStyle={[s.fill, s.ml6]}
              />
            </View>

            <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
            <Input label="Billing Address" value={address} onChangeText={setAddress} multiline numberOfLines={2} />

            <Text style={[styles.subHeader, s.text, s.mt12]}>Settlement Bank &amp; UPI Details</Text>
            <Input label="Bank Name" value={bankName} onChangeText={setBankName} placeholder="HDFC Bank" />
            <Input label="Account Number" value={bankAccountNumber} onChangeText={setBankAccountNumber} keyboardType="numeric" />

            <Input
              label="Bank IFSC Code"
              value={bankIfsc}
              onChangeText={setBankIfsc}
              autoCapitalize="characters"
              placeholder="HDFC0001234"
              style={s.mono}
            />

            <Input
              label="Primary UPI VPA / QR ID"
              value={upiId}
              onChangeText={setUpiId}
              autoCapitalize="none"
              placeholder="store@upi"
              style={s.mono}
            />

            <Button title="Save Profile Settings" onPress={handleSaveProfile} style={s.mt14} />
          </View>
        )}
      </Card>

      {/* 2.5. App Language / Bhasha Accordion Card */}
      <Card style={styles.sectionCard}>
        <TouchableOpacity
          style={styles.accordionHeader}
          onPress={() => toggleSection('language')}
          activeOpacity={0.7}
        >
          <View style={[styles.accordionIconWrap, s.fillElevated]}>
            <IconifyIcon name="lucide:globe" size={18} color={colors.text} />
          </View>
          <View style={[s.fill, s.ml12]}>
            <Text style={[styles.accordionTitle, s.text]}>{t.settings.languageSection}</Text>
            <Text style={[styles.accordionSubtitle, s.textMuted]}>
              {language === 'hinglish' ? t.settings.hinglish : t.settings.englishSimple}
            </Text>
          </View>
          <IconifyIcon
            name={expandedSection === 'language' ? 'lucide:chevron-up' : 'lucide:chevron-down'}
            size={18}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        {expandedSection === 'language' && (
          <View style={[styles.accordionBody, s.lineTop]}>
            <Text style={[styles.sectionSubtitle, s.textMuted]}>
              {t.settings.languageSubtitle}
            </Text>
            <View style={[styles.segmentedRow, s.line]}>
              <TouchableOpacity
                style={[styles.segmentBtn, language === 'en_simple' && s.fillSelected]}
                onPress={() => setLanguage('en_simple')}
                activeOpacity={0.8}
              >
                <Text style={[styles.segmentText, language === 'en_simple' ? s.textSelected : s.textMuted]}>
                  {t.settings.englishSimple}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segmentBtn, language === 'hinglish' && s.fillSelected]}
                onPress={() => setLanguage('hinglish')}
                activeOpacity={0.8}
              >
                <Text style={[styles.segmentText, language === 'hinglish' ? s.textSelected : s.textMuted]}>
                  {t.settings.hinglish}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </Card>

      {/* 3. Business Operational Model Accordion Card */}
      <Card style={styles.sectionCard}>
        <TouchableOpacity
          style={styles.accordionHeader}
          onPress={() => toggleSection('business_model')}
          activeOpacity={0.7}
        >
          <View style={[styles.accordionIconWrap, s.fillElevated]}>
            <IconifyIcon name="lucide:store" size={18} color={colors.text} />
          </View>
          <View style={[s.fill, s.ml12]}>
            <Text style={[styles.accordionTitle, s.text]}>Business Operational Model</Text>
            <Text style={[styles.accordionSubtitle, s.textMuted]}>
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
          <View style={[styles.accordionBody, s.lineTop]}>
            <Text style={[styles.sectionSubtitle, s.textMuted, s.mb12]}>
              Select your business vertical to adjust inventory tabs, dual-pricing slabs, and automated raw material deduction.
            </Text>

            {Object.values(BUSINESS_CONFIGS).map((cfg) => {
              const isSelected = businessType === cfg.id;

              return (
                <TouchableOpacity
                  key={cfg.id}
                  style={[
                    styles.modelCard,
                    s.fillElevated, isSelected ? [s.linePrimary, s.border2] : [s.line, s.border1],
                  ]}
                  onPress={() => setBusinessType(cfg.id)}
                >
                  <View style={styles.modelHeader}>
                    <Text style={[styles.modelTitle, s.text]}>
                      {cfg.title}
                    </Text>
                    {isSelected && <Badge label="Active Model" variant="primary" />}
                  </View>
                  <Text style={[s.size11, s.textMuted, s.mt4]}>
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
          <View style={[styles.accordionIconWrap, s.fillElevated]}>
            <IconifyIcon name="lucide:sun" size={18} color={colors.text} />
          </View>
          <View style={[s.fill, s.ml12]}>
            <Text style={[styles.accordionTitle, s.text]}>Appearance & Theme</Text>
            <Text style={[styles.accordionSubtitle, s.textMuted]}>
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
          <View style={[styles.accordionBody, s.lineTop]}>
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
                      isActive ? s.fillSelected : [s.fillElevated, s.line],
                    ]}
                    onPress={() => setThemeMode(t.id)}
                  >
                    <View style={[s.row, s.gap6]}>
                      <IconifyIcon
                        name={t.icon}
                        size={14}
                        color={isActive ? colors.primary : colors.text}
                      />
                      <Text
                        style={[isActive ? s.textSelected : s.text, s.weight700, s.size12]}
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

      {/* Local AI models */}
      <Card style={styles.sectionCard}>
        <TouchableOpacity
          style={styles.accordionHeader}
          onPress={() => toggleSection('local_ai')}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityState={{ expanded: expandedSection === 'local_ai' }}
        >
          <View style={[styles.accordionIconWrap, s.fillElevated]}>
            <IconifyIcon name="lucide:sparkles" size={18} color={colors.text} />
          </View>
          <View style={[s.fill, s.ml12]}>
            <Text style={[styles.accordionTitle, s.text]}>Local AI</Text>
            <Text style={[styles.accordionSubtitle, s.textMuted]}>
              {LOCAL_AI_PROBLEM || 'Download and choose a model'}
            </Text>
          </View>
          <IconifyIcon
            name={expandedSection === 'local_ai' ? 'lucide:chevron-up' : 'lucide:chevron-down'}
            size={18}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        {expandedSection === 'local_ai' && (
          <View style={[styles.accordionBody, s.lineTop]}>
            <Text style={[s.size13, s.textMuted, s.mb12]}>
              {!LOCAL_AI_PROBLEM
                ? 'Lets the Store Assistant understand questions in your own words, without internet. To use it, open Store Assistant, tap + and choose Local AI.'
                : deviceCannotRunAi
                ? 'Local AI needs a 64-bit phone. The Store Assistant still works without it.'
                : 'Local AI does not run in Expo Go, a browser or on iPhone. Install the OptiStore Android app to download a model. The Store Assistant still works without it.'}
            </Text>
            <Button title="Manage Models" disabled={!!LOCAL_AI_PROBLEM} onPress={() => setModelsVisible(true)} />
          </View>
        )}
      </Card>
      {modelsVisible && <ModelManager close={() => setModelsVisible(false)} />}

      {/* 4b. Store Modules & Capabilities Accordion Card */}
      <Card style={styles.sectionCard}>
        <TouchableOpacity
          style={styles.accordionHeader}
          onPress={() => toggleSection('store_modules')}
          activeOpacity={0.7}
        >
          <View style={[styles.accordionIconWrap, s.fillElevated]}>
            <IconifyIcon name="lucide:toggle-right" size={18} color={colors.text} />
          </View>
          <View style={[s.fill, s.ml12]}>
            <Text style={[styles.accordionTitle, s.text]}>Store Modules & Capabilities</Text>
            <Text style={[styles.accordionSubtitle, s.textMuted]}>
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
          <View style={[styles.accordionBody, s.lineTop]}>
            <Text style={[styles.sectionSubtitle, s.textMuted]}>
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
                desc: 'HSN-wise sales for GSTR-1 and input tax credit.',
                icon: 'lucide:receipt' as const,
              },
            ].map((toggle) => (
              <Pressable
                key={toggle.key}
                style={[
                  styles.moduleToggleRow,
                  s.fillElevated, s.line,
                ]}
                onPress={() => toggleFeatureFlag(toggle.key, !featureFlags[toggle.key])}
              >
                <View style={[styles.moduleToggleIcon, s.fillSurface]}>
                  <IconifyIcon name={toggle.icon} size={16} color={colors.text} />
                </View>
                <View style={[s.fill, s.ml10]}>
                  <Text style={[styles.switchLabel, s.text]}>{toggle.label}</Text>
                  <Text style={[styles.switchDesc, s.textMuted]}>{toggle.desc}</Text>
                </View>
                <Switch
                  value={featureFlags[toggle.key]}
                  onValueChange={(val) => toggleFeatureFlag(toggle.key, val)}
                  thumbColor={featureFlags[toggle.key] ? colors.primary : colors.textTertiary}
                  trackColor={{ false: colors.border, true: colors.primaryLight }}
                />
              </Pressable>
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
          <View style={[styles.accordionIconWrap, s.fillElevated]}>
            <IconifyIcon name="lucide:shield" size={18} color={colors.text} />
          </View>
          <View style={[s.fill, s.ml12]}>
            <Text style={[styles.accordionTitle, s.text]}>Data & Cloud Backup</Text>
            <Text style={[styles.accordionSubtitle, s.textMuted]}>
              {backupHealth.hoursElapsed === Infinity
                ? 'No backup recorded yet'
                : `Last backup ${backupHealth.hoursElapsed}h ago`}
            </Text>
            <Badge
              label={backupHealth.isHealthy ? 'Protected' : 'Backup Overdue'}
              variant={backupHealth.isHealthy ? 'success' : 'danger'}
              style={s.mt6}
            />
          </View>
          <IconifyIcon
            name={expandedSection === 'database_cloud' ? 'lucide:chevron-up' : 'lucide:chevron-down'}
            size={18}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        {expandedSection === 'database_cloud' && (
          <View style={[styles.accordionBody, s.lineTop]}>
            <Text style={[styles.sectionSubtitle, s.textMuted]}>
              Back up your store data to Google Drive (last 7 days are kept), or export a copy to share or save.
            </Text>

            {/* Google Account Info Card */}
            <View style={[styles.modelCard, s.fillElevated, s.line, s.mb12]}>
              <View style={[s.row, s.gap8]}>
                <IconifyIcon name="logos:google-icon" size={18} />
                <View style={s.fill}>
                  <Text style={[s.size13, s.weight700, s.text]}>
                    Google Drive Backup
                  </Text>
                  <Text style={[s.size11, s.textMuted, s.mt1]}>
                    {googleEmail ? `Connected as ${googleEmail}` : 'Signs in on backup request'}
                  </Text>
                </View>
              </View>
            </View>

            <View style={s.gap10}>
              <Button
                title={isBackingUp ? 'Uploading Backup...' : 'Backup Now to Google Drive'}
                icon={<IconifyIcon name="lucide:cloud" size={16} color={colors.onPrimary} />}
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

            <View style={[s.h1, s.fillBorder, s.mv14]} />

            <Text style={[styles.sectionTitle, s.text, s.size14]}>Sample Data & Reset</Text>
            <Text style={[styles.sectionSubtitle, s.textMuted]}>
              Seed business demo catalogs or wipe local records.
            </Text>

            <Button
              title="Load Sample Catalog Data"
              variant="secondary"
              onPress={handleLoadSampleData}
              style={s.mb10}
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
          <View style={[styles.accordionIconWrap, s.fillElevated]}>
            <IconifyIcon name="lucide:link" size={18} color={colors.text} />
          </View>
          <View style={[s.fill, s.ml12]}>
            <Text style={[styles.accordionTitle, s.text]}>Integrations Hub</Text>
            <Text style={[styles.accordionSubtitle, s.textMuted]}>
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
          <View style={[styles.accordionBody, s.lineTop]}>
            <View style={[styles.integrationCard, s.fillElevated]}>
              <View style={[styles.integrationIcon, s.fillSurface, s.line, s.border1]}>
                <IconifyIcon name="lucide:qr-code" size={18} color={colors.text} />
              </View>
              <View style={[s.fill, s.ml12]}>
                <View style={[s.row, s.gap6, s.wrap]}>
                  <Text style={[styles.integrationTitle, s.text]}>UPI Dynamic QR Payments</Text>
                  <Badge
                    label={businessProfile.upiId ? 'Connected' : 'Add UPI ID'}
                    variant={businessProfile.upiId ? 'success' : 'neutral'}
                  />
                </View>
                <Text style={[styles.integrationDesc, s.textMuted]}>
                  Generate exact-amount UPI QR codes at POS checkout. Configure your UPI ID in Legal Business &amp; GST Profile above.
                </Text>
              </View>
            </View>

            <Text style={[styles.sectionSubtitle, s.textFaint, s.mb0, s.mt4]}>
              Upcoming integrations: WhatsApp Business API, Razorpay/Stripe Gateway, and Tally/Zoho Books Export.
            </Text>
          </View>
        )}
      </Card>

      {/* Test Receipt Preview Modal */}
      <Modal
        visible={isPreviewModalOpen}
        title={`Receipt Preview [${paperWidth}]`}
        onClose={() => setIsPreviewModalOpen(false)}
      >
        <View style={[styles.receiptPaper, s.receiptPaper]}>
          <Text style={styles.receiptMonoText}>{receiptPreviewText}</Text>
        </View>
        <View style={[s.horizontal, s.gap10, s.mt14]}>
          <Button
            title="Close"
            variant="outline"
            onPress={() => setIsPreviewModalOpen(false)}
            style={s.fill}
          />
          <Button
            title="Send to Printer App"
            icon={<IconifyIcon name="lucide:printer" size={15} color={colors.onPrimary} />}
            variant="primary"
            onPress={handleDispatchPrint}
            style={s.fill}
          />
        </View>
      </Modal>
    </KeyboardAwareContainer>
  );
};
