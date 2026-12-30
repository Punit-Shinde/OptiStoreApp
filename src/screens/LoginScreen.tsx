import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Dimensions,
  TextInput,
  ScrollView,
} from 'react-native';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { Modal } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';
import { IconifyIcon } from '../components/ui/IconifyIcon';

const { width } = Dimensions.get('window');

const SLIDES = [
  {
    title: 'Smart Inventory & Stock Control',
    description:
      'Track inventory, manage restocks, and keep shelves stocked with smarter ordering and real-time product insights.',
  },
  {
    title: 'Fast POS Checkout & GST Invoices',
    description:
      'Generate A4 GST tax invoices and 80mm thermal receipts in seconds with automated CGST, SGST, and IGST calculations.',
  },
  {
    title: 'Multi-Store & Wholesale Channels',
    description:
      'Support retail counters, B2B wholesale pricing slabs, customer credit limits, and automated supplier reorder tracking.',
  },
  {
    title: 'AI Stock Intelligence & BOM Recipes',
    description:
      'Forecast inventory demand, execute automated production batches, and prevent costly stockouts effortlessly.',
  },
];

export const LoginScreen: React.FC = () => {
  const { colors, login, signup } = useAppStore();
  const [activeSlide, setActiveSlide] = useState(0);

  // Modals state
  const [loginModalVisible, setLoginModalVisible] = useState(false);
  const [signupModalVisible, setSignupModalVisible] = useState(false);
  const [infoModalVisible, setInfoModalVisible] = useState(false);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [storeName, setStoreName] = useState('');

  const handleLoginSubmit = () => {
    if (!email.trim()) {
      Alert.alert('Email Required', 'Please enter your email address.');
      return;
    }
    login(email.trim());
    setLoginModalVisible(false);
  };

  const handleSignupSubmit = () => {
    if (!email.trim() || !fullName.trim()) {
      Alert.alert('Fields Required', 'Please provide your full name and email address.');
      return;
    }
    signup(email.trim(), fullName.trim(), storeName.trim() || undefined);
    setSignupModalVisible(false);
  };

  const isLightMode = colors.statusBarStyle === 'dark-content';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isLightMode ? '#FFFFFF' : colors.background }]}>
      <StatusBar barStyle={isLightMode ? 'dark-content' : 'light-content'} backgroundColor={isLightMode ? '#FFFFFF' : colors.background} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Top Circular 3D Illustration */}
        <View style={styles.heroContainer}>
          <View style={[styles.circleMask, { backgroundColor: isLightMode ? '#F8FAFC' : colors.surface, borderColor: colors.border }]}>
            <Image
              source={require('../../assets/onboarding-hero.jpg')}
              style={styles.heroImage}
              resizeMode="cover"
            />
          </View>
        </View>

        {/* Centered Descriptive Slide Content */}
        <View style={styles.textContainer}>
          <Text style={[styles.slideDescription, { color: isLightMode ? '#525252' : '#A3A3A3' }]}>
            {SLIDES[activeSlide].description}
          </Text>

          {/* Carousel Pagination Dots */}
          <View style={styles.paginationRow}>
            {SLIDES.map((_, index) => {
              const isActive = index === activeSlide;
              return (
                <TouchableOpacity
                  key={index}
                  onPress={() => setActiveSlide(index)}
                  style={[
                    styles.dot,
                    {
                      backgroundColor: isActive ? colors.primary : isLightMode ? '#D4D4D4' : '#404040',
                      width: isActive ? 6 : 5,
                      height: isActive ? 6 : 5,
                    },
                  ]}
                />
              );
            })}
          </View>
        </View>

        {/* Action Buttons Section */}
        <View style={styles.buttonSection}>
          {/* 1. Primary Solid Button: Sign Up */}
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            activeOpacity={0.88}
            onPress={() => setSignupModalVisible(true)}
          >
            <Text style={[styles.primaryBtnText, { color: isLightMode ? '#FFFFFF' : '#09090B' }]}>Sign Up</Text>
          </TouchableOpacity>

          {/* 2. Secondary White/Dark Pill Button: Log In */}
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              {
                backgroundColor: isLightMode ? '#FFFFFF' : colors.surface,
                borderColor: isLightMode ? '#E4E4E7' : colors.border,
              },
            ]}
            activeOpacity={0.85}
            onPress={() => setLoginModalVisible(true)}
          >
            <Text style={[styles.secondaryBtnText, { color: isLightMode ? '#09090B' : colors.text }]}>
              Log In
            </Text>
          </TouchableOpacity>

          {/* 3. Text Link: Subscription and Privacy Info */}
          <TouchableOpacity
            style={styles.infoLinkBtn}
            activeOpacity={0.7}
            onPress={() => setInfoModalVisible(true)}
          >
            <Text style={[styles.infoLinkText, { color: colors.textSecondary }]}>
              Subscription and Privacy Info
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Log In Modal */}
      <Modal visible={loginModalVisible} title="Log In to OptiStore" onClose={() => setLoginModalVisible(false)}>
        <View style={styles.modalBody}>
          <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
            Enter your business credentials to access your inventory and POS terminal.
          </Text>

          <View style={styles.formGroup}>
            <Text style={[styles.formLabel, { color: colors.text }]}>Email Address *</Text>
            <TextInput
              style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
              placeholder="e.g. store@company.com"
              placeholderTextColor={colors.textTertiary}
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={[styles.formLabel, { color: colors.text }]}>Password</Text>
            <View style={styles.passwordWrap}>
              <TextInput
                style={[styles.formInput, styles.passwordInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
                placeholder="••••••••"
                placeholderTextColor={colors.textTertiary}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                style={styles.passwordToggle}
                onPress={() => setShowPassword((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                <IconifyIcon name={showPassword ? 'lucide:eye-off' : 'lucide:eye'} size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>

          <Button title="Log In to Store" onPress={handleLoginSubmit} style={{ marginTop: 8 }} />
        </View>
      </Modal>

      {/* Sign Up Modal */}
      <Modal visible={signupModalVisible} title="Create OptiStore Account" onClose={() => setSignupModalVisible(false)}>
        <View style={styles.modalBody}>
          <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
            Set up your store, sync stock across devices, and start billing in under 1 minute.
          </Text>

          <View style={styles.formGroup}>
            <Text style={[styles.formLabel, { color: colors.text }]}>Full Name *</Text>
            <TextInput
              style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
              placeholder="e.g. Rajesh Sharma"
              placeholderTextColor={colors.textTertiary}
              value={fullName}
              onChangeText={setFullName}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={[styles.formLabel, { color: colors.text }]}>Store / Business Name</Text>
            <TextInput
              style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
              placeholder="e.g. Sharma General Store"
              placeholderTextColor={colors.textTertiary}
              value={storeName}
              onChangeText={setStoreName}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={[styles.formLabel, { color: colors.text }]}>Email Address *</Text>
            <TextInput
              style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
              placeholder="e.g. manager@store.com"
              placeholderTextColor={colors.textTertiary}
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          <Button title="Create Store Account" onPress={handleSignupSubmit} style={{ marginTop: 8 }} />
        </View>
      </Modal>

      {/* Subscription & Privacy Info Modal */}
      <Modal visible={infoModalVisible} title="Subscription & Privacy Terms" onClose={() => setInfoModalVisible(false)}>
        <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, marginBottom: 4 }}>
            <IconifyIcon name="lucide:shield" size={16} color={colors.textSecondary} />
            <Text style={[styles.infoHeading, { color: colors.text, marginTop: 0, marginBottom: 0 }]}>Data Security & Local Privacy</Text>
          </View>
          <Text style={[styles.infoParagraph, { color: colors.textSecondary }]}>
            OptiStore stores your catalog, sales, invoices, and customer records locally on your device.
          </Text>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, marginBottom: 4 }}>
            <IconifyIcon name="lucide:credit-card" size={16} color={colors.textSecondary} />
            <Text style={[styles.infoHeading, { color: colors.text, marginTop: 0, marginBottom: 0 }]}>Subscription Plans</Text>
          </View>
          <Text style={[styles.infoParagraph, { color: colors.textSecondary }]}>
            OptiStore offers Starter (Free), Standard ($19/mo), Pro Enterprise ($29/mo), and Ultimate plans with multi-store sync and GST tax invoice generation.
          </Text>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, marginBottom: 4 }}>
            <IconifyIcon name="lucide:receipt" size={16} color={colors.textSecondary} />
            <Text style={[styles.infoHeading, { color: colors.text, marginTop: 0, marginBottom: 0 }]}>Compliance & Terms</Text>
          </View>
          <Text style={[styles.infoParagraph, { color: colors.textSecondary }]}>
            Invoices generated are fully compliant with the Indian GST framework (CGST, SGST, IGST) with standard A4 and 80mm thermal layouts.
          </Text>

          <Button title="Got it, Continue" onPress={() => setInfoModalVisible(false)} style={{ marginTop: 16 }} />
        </ScrollView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 36,
    paddingBottom: 32,
  },
  heroContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  circleMask: {
    width: width * 0.72,
    height: width * 0.72,
    maxWidth: 280,
    maxHeight: 280,
    borderRadius: (width * 0.72) / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  textContainer: {
    alignItems: 'center',
    paddingHorizontal: 12,
    marginTop: 28,
  },
  slideDescription: {
    fontSize: 14.5,
    lineHeight: 22,
    textAlign: 'center',
    fontWeight: '400',
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    gap: 6,
  },
  dot: {
    borderRadius: 3,
  },
  buttonSection: {
    width: '100%',
    marginTop: 36,
    gap: 12,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  secondaryBtn: {
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  infoLinkBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  infoLinkText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  modalBody: {
    paddingVertical: 4,
  },
  modalSubtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 16,
  },
  formGroup: {
    marginBottom: 12,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  formInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13.5,
  },
  passwordWrap: {
    justifyContent: 'center',
  },
  passwordInput: {
    paddingRight: 48,
  },
  passwordToggle: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoHeading: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 4,
  },
  infoParagraph: {
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 10,
  },
});
