import React, { useMemo, useState } from 'react';
import { View, TouchableOpacity, StatusBar, ScrollView, PanResponder, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TextInput as PaperTextInput } from 'react-native-paper';
import { Text } from '../components/ui/Text';
import { Input } from '../components/ui/Input';
import { Notice } from '../components/ui/Notice';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { Modal } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';
import { TEST_TOOLS_ALLOWED } from '../devTools/flags';
import { showRecoveryCode } from '../lib/recoveryCodeAlert';
import { CheckRow } from '../components/ui/CheckRow';
import { TermsText } from '../components/TermsText';
import { OnboardingSlideHero } from '../components/Illustrations';
import { HIT_SLOP } from '../styles/global';
import { loginStyles as styles } from '../styles/screens/login';
import { useStyles } from '../styles/useStyles';

const SLIDES = [
  {
    title: 'Know Your Stock',
    description: 'See what you have, what is running low and what to order.',
  },
  {
    title: 'Make Bills Fast',
    description: 'Make GST bills in seconds and print them on small or wide paper. GST is worked out for you.',
  },
  {
    title: 'Retail and Wholesale Prices',
    description: 'Keep both prices for each item, give udhar with a limit, and order from suppliers in one tap.',
  },
  {
    title: 'Make Your Own Products',
    description: 'Save the recipe once. Raw material comes out of stock each time you make the item.',
  },
];

export const LoginScreen: React.FC = () => {
  const { colors, login, signup, resetPassword, startTestSession } = useAppStore();
  const { s } = useStyles();
  const { width } = useWindowDimensions();
  const [activeSlide, setActiveSlide] = useState(0);

  const slideSwipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (g.dx < -40) setActiveSlide((prev) => Math.min(SLIDES.length - 1, prev + 1));
          else if (g.dx > 40) setActiveSlide((prev) => Math.max(0, prev - 1));
        },
      }),
    [],
  );

  // Modals state
  const [loginModalVisible, setLoginModalVisible] = useState(false);
  const [signupModalVisible, setSignupModalVisible] = useState(false);
  const [infoModalVisible, setInfoModalVisible] = useState(false);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [formError, setFormError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [fullName, setFullName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [hasAgreed, setHasAgreed] = useState(false);
  // The terms open inside the sign up form, because iOS cannot show one popup over another
  const [readingTerms, setReadingTerms] = useState(false);

  // These return the save, so the button locks at the first tap
  const handleLoginSubmit = () => {
    if (!email.trim()) {
      setFormError('Please enter your email address.');
      return;
    }
    return submit(() => login(email, password));
  };

  const handleSignupSubmit = () => {
    if (!fullName.trim() || !storeName.trim()) {
      setFormError('Please enter your name and store name.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (!hasAgreed) {
      setFormError('Please read and agree to the Terms and Conditions.');
      return;
    }
    return submit(() => signup(email, fullName, storeName, password));
  };

  const handleResetSubmit = () => submit(() => resetPassword(email, recoveryCode, password));

  // Signup and reset return a recovery code, which is shown only this once
  const submit = async (action: () => Promise<string | void>) => {
    if (isBusy) return;
    setIsBusy(true);
    setFormError('');
    try {
      const code = await action();
      if (code) showRecoveryCode(code);
    } catch (err: any) {
      setFormError(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setIsBusy(false);
    }
  };

  const skipLogin = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      await startTestSession();
    } catch (err: any) {
      console.warn('[LoginScreen] Could not skip login:', err);
      Alert.alert('Could Not Skip Login', err?.message || 'Please try again.');
      setIsBusy(false);
    }
  };

  const openForm = (form: 'login' | 'signup') => {
    setFormError('');
    setPassword('');
    setIsResetting(false);
    setReadingTerms(false);
    if (form === 'login') setLoginModalVisible(true);
    else setSignupModalVisible(true);
  };

  const renderPasswordField = (label: string) => (
    <Input
      label={label}
      secureTextEntry={!showPassword}
      autoCapitalize="none"
      autoCorrect={false}
      value={password}
      onChangeText={setPassword}
      {...({
        right: (
          <PaperTextInput.Icon
            icon={showPassword ? 'lucide:eye-off' : 'lucide:eye'}
            color={colors.textSecondary}
            onPress={() => setShowPassword((v) => !v)}
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
          />
        ),
      } as object)}
    />
  );

  const renderFormError = () => (formError ? <Notice tone="danger" text={formError} /> : null);

  const isLightMode = colors.statusBarStyle === 'dark-content';

  return (
    <SafeAreaView style={[styles.container, s.fillCanvas]}>
      <StatusBar barStyle={isLightMode ? 'dark-content' : 'light-content'} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View {...slideSwipeResponder.panHandlers}>
          {/* Theme-aware slide illustration */}
          <View style={styles.heroContainer}>
            <OnboardingSlideHero slide={activeSlide} size={Math.min(width * 0.68, 260)} />
          </View>

          {/* Centered Descriptive Slide Content */}
          <View style={styles.textContainer}>
            <Text style={[s.size20, s.weight800, s.text, s.textCentre, s.mb8]}>{SLIDES[activeSlide].title}</Text>
            <Text style={[styles.slideDescription, s.textMuted]}>{SLIDES[activeSlide].description}</Text>

            {/* Carousel Pagination Dots */}
            <View style={styles.paginationRow}>
              {SLIDES.map((slide, index) => {
                const isActive = index === activeSlide;
                return (
                  <TouchableOpacity
                    key={slide.title}
                    hitSlop={HIT_SLOP}
                    onPress={() => setActiveSlide(index)}
                    accessibilityRole="button"
                    accessibilityLabel={`Slide ${index + 1}: ${slide.title}`}
                    style={[styles.dot, isActive ? [s.fillPrimary, s.w6, s.h6] : [s.fillControl, s.w5, s.h5]]}
                    accessibilityState={{ selected: isActive }}
                  />
                );
              })}
            </View>
          </View>
        </View>

        {/* Action Buttons Section */}
        <View style={styles.buttonSection}>
          {/* 1. Primary Solid Button: Sign Up */}
          <TouchableOpacity
            style={[styles.primaryBtn, s.fillPrimary]}
            activeOpacity={0.88}
            onPress={() => openForm('signup')}
            accessibilityRole="button"
          >
            <Text style={[styles.primaryBtnText, s.textOnPrimary]}>Sign Up</Text>
          </TouchableOpacity>

          {/* 2. Secondary White/Dark Pill Button: Log In */}
          <TouchableOpacity
            style={[styles.secondaryBtn, s.fillButton, s.line]}
            activeOpacity={0.85}
            onPress={() => openForm('login')}
            accessibilityRole="button"
          >
            <Text style={[styles.secondaryBtnText, s.text]}>Log In</Text>
          </TouchableOpacity>

          {TEST_TOOLS_ALLOWED && (
            <Button
              title={isBusy ? 'Opening...' : 'Skip Login (Testing)'}
              variant="outline"
              disabled={isBusy}
              onPress={skipLogin}
              style={s.testButton}
            />
          )}

          <Text style={[styles.trustText, s.textMuted]}>Works without internet • Your data is saved on this phone</Text>

          {/* 3. Text Link: Terms and Privacy */}
          <TouchableOpacity
            style={styles.infoLinkBtn}
            activeOpacity={0.7}
            onPress={() => setInfoModalVisible(true)}
            accessibilityRole="button"
          >
            <Text style={[styles.infoLinkText, s.textMuted]}>Terms and Privacy</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Log In Modal */}
      <Modal visible={loginModalVisible} title="Log In to OptiStore" onClose={() => setLoginModalVisible(false)}>
        <View style={styles.modalBody}>
          <Text style={[styles.modalSubtitle, s.textMuted]}>Enter the email and password you chose on this phone.</Text>

          <Input
            label="Email Address *"
            placeholder="Example: store@company.com"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />

          {isResetting && (
            <Input
              label="Recovery Code *"
              placeholder="XXXX-XXXX-XXXX"
              autoCapitalize="characters"
              autoCorrect={false}
              value={recoveryCode}
              onChangeText={setRecoveryCode}
            />
          )}

          {renderPasswordField(isResetting ? 'New Password *' : 'Password *')}
          {renderFormError()}

          <Button
            title={isBusy ? 'Please wait...' : isResetting ? 'Set New Password' : 'Log In to Store'}
            disabled={isBusy}
            onPress={isResetting ? handleResetSubmit : handleLoginSubmit}
            style={s.mt8}
          />
          <TouchableOpacity
            style={styles.infoLinkBtn}
            onPress={() => {
              setFormError('');
              setPassword('');
              setIsResetting(!isResetting);
            }}
            accessibilityRole="button"
          >
            <Text style={[styles.infoLinkText, s.textPrimary]}>
              {isResetting ? 'Back to Log In' : 'Forgot Password?'}
            </Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* Sign Up Modal */}
      <Modal
        visible={signupModalVisible}
        title={readingTerms ? 'Terms and Conditions' : 'Create OptiStore Account'}
        onClose={() => (readingTerms ? setReadingTerms(false) : setSignupModalVisible(false))}
      >
        {readingTerms ? (
          <>
            <TermsText />
            <Button
              title="I Agree"
              onPress={() => {
                setHasAgreed(true);
                setFormError('');
                setReadingTerms(false);
              }}
              style={s.mt16}
            />
          </>
        ) : (
          <View style={styles.modalBody}>
            <Text style={[styles.modalSubtitle, s.textMuted]}>
              Set up your store on this phone and start billing in a minute.
            </Text>

            <Input
              label="Full Name *"
              placeholder="Example: Rajesh Sharma"
              value={fullName}
              onChangeText={setFullName}
            />

            <Input
              label="Store Name *"
              placeholder="Example: Sharma General Store"
              value={storeName}
              onChangeText={setStoreName}
            />

            <Input
              label="Email Address *"
              placeholder="Example: manager@store.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />

            {renderPasswordField('Password * (at least 6 characters)')}
            <CheckRow
              label="I agree to the Terms and Conditions, and to my store data being saved on this phone."
              checked={hasAgreed}
              onChange={(checked) => {
                setHasAgreed(checked);
                setFormError('');
              }}
            />
            <TouchableOpacity
              style={styles.termsLink}
              hitSlop={HIT_SLOP}
              onPress={() => setReadingTerms(true)}
              accessibilityRole="button"
            >
              <Text style={s.linkText}>Read the Terms and Conditions</Text>
            </TouchableOpacity>
            {renderFormError()}

            <Button
              title={isBusy ? 'Please wait...' : 'Create Store Account'}
              disabled={isBusy}
              onPress={handleSignupSubmit}
              style={s.mt8}
            />
          </View>
        )}
      </Modal>

      {/* Terms, for reading only */}
      <Modal visible={infoModalVisible} title="Terms and Privacy" onClose={() => setInfoModalVisible(false)}>
        <TermsText />
        <Button title="Close" onPress={() => setInfoModalVisible(false)} style={s.mt16} />
      </Modal>
    </SafeAreaView>
  );
};
