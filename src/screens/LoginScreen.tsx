import React, { useMemo } from 'react';
import { View, TouchableOpacity, StatusBar, ScrollView, PanResponder, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../components/ui/Text';
import { Notice } from '../components/ui/Notice';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { Modal } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';
import { TEST_TOOLS_ALLOWED } from '../devTools/flags';
import { LanguageTabs } from '../components/LanguageTabs';
import { RestoreOptions } from '../components/RestoreOptions';
import { TermsText } from '../components/TermsText';
import { OnboardingSlideHero } from '../components/Illustrations';
import { LoginForm } from './login/LoginForm';
import { SignupForm } from './login/SignupForm';
import { HIT_SLOP } from '../styles/global';
import { loginStyles as styles } from '../styles/screens/login';
import { useStyles } from '../styles/useStyles';
import { typed, useFields } from '../stores/useFields';
import { useMutation } from '../stores/useMutation';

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
  const { colors, hasAccount, hasStore, businessProfile, reopenStore, startTestSession } = useAppStore(
    'colors',
    'hasAccount',
    'hasStore',
    'businessProfile',
    'reopenStore',
    'startTestSession',
  );
  const { s } = useStyles();
  const { width } = useWindowDimensions();
  const [{ activeSlide }, { activeSlide: setActiveSlide }] = useFields(() => ({
    activeSlide: 0,
  }));

  const slideSwipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (g.dx < -40) setActiveSlide((prev) => Math.min(SLIDES.length - 1, prev + 1));
          else if (g.dx > 40) setActiveSlide((prev) => Math.max(0, prev - 1));
        },
      }),
    [setActiveSlide],
  );

  // One popup at a time
  const [{ open }, { open: setOpen }] = useFields(() => ({ open: typed<'login' | 'signup' | 'terms' | null>(null) }));
  const close = () => setOpen(null);

  const { busy: isSkipping, submit } = useMutation();
  const skipLogin = () =>
    submit(startTestSession, (err) => Alert.alert('Could Not Skip Login', err?.message || 'Please try again.'));

  const isLightMode = colors.statusBarStyle === 'dark-content';

  return (
    <SafeAreaView style={[styles.container, s.fillCanvas]}>
      <StatusBar barStyle={isLightMode ? 'dark-content' : 'light-content'} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <LanguageTabs />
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
          {hasStore && !hasAccount && (
            <Notice
              tone="success"
              text={`${businessProfile.tradeName} is on this phone. Sign up to choose its email and password.`}
            />
          )}

          {/* A phone holds one account, so only one of these can work */}
          <TouchableOpacity
            style={[styles.primaryBtn, s.fillPrimary]}
            activeOpacity={0.88}
            onPress={() => setOpen(hasAccount ? 'login' : 'signup')}
            accessibilityRole="button"
          >
            <Text style={[styles.primaryBtnText, s.textOnPrimary]}>{hasAccount ? 'Log In' : 'Sign Up'}</Text>
          </TouchableOpacity>

          {!hasAccount && <RestoreOptions disabled={isSkipping} onRestored={reopenStore} />}

          {TEST_TOOLS_ALLOWED && (
            <Button
              title={isSkipping ? 'Opening...' : 'Skip Login (Testing)'}
              variant="outline"
              disabled={isSkipping}
              onPress={skipLogin}
              style={s.testButton}
            />
          )}

          <Text style={[styles.trustText, s.textMuted]}>Works without internet • Your data is saved on this phone</Text>

          {/* Terms and Privacy */}
          <TouchableOpacity
            style={styles.infoLinkBtn}
            activeOpacity={0.7}
            onPress={() => setOpen('terms')}
            accessibilityRole="button"
          >
            <Text style={[styles.infoLinkText, s.textMuted]}>Terms and Privacy</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal visible={open === 'login'} title="Log In to OptiStore" onClose={close}>
        <LoginForm />
      </Modal>
      <SignupForm visible={open === 'signup'} onClose={close} />

      {/* Terms, for reading only */}
      <Modal visible={open === 'terms'} title="Terms and Privacy" onClose={close}>
        <TermsText />
        <Button title="Close" onPress={close} style={s.mt16} />
      </Modal>
    </SafeAreaView>
  );
};
