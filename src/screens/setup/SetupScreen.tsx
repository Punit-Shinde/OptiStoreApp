import React, { useEffect, useRef } from 'react';
import { BackHandler, StatusBar, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAwareContainer } from '../../components/common/KeyboardAwareContainer';
import { FeatureSwitches } from '../../components/FeatureSwitches';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { IconifyIcon, type IconifyName } from '../../components/ui/IconifyIcon';
import { Input } from '../../components/ui/Input';
import { SelectField } from '../../components/ui/SelectField';
import { Text } from '../../components/ui/Text';
import { BUSINESS_CONFIGS, type BusinessTypeId } from '../../lib/businessConfig';
import { customAlert as Alert } from '../../lib/customAlert';
import { useAppStore } from '../../lib/store';
import { storeDetailProblem } from '../../lib/storeDetails';
import { getGstinState, INDIAN_STATES } from '../../lib/taxEngine';
import { useFieldErrors } from '../../lib/useFieldErrors';
import { useKeyboardHeight } from '../../lib/useKeyboardHeight';
import { setupStyles as styles } from '../../styles/screens/setup';
import { useStyles } from '../../styles/useStyles';
import { typed, useFields } from '../../stores/useFields';
import { useMutation } from '../../stores/useMutation';

const TYPES: { id: BusinessTypeId; title: string; detail: string; icon: IconifyName }[] = [
  { id: 'retail', title: 'Retail shop', detail: 'You sell to walk-in customers', icon: 'lucide:store' },
  { id: 'wholesale', title: 'Wholesale', detail: 'You sell in bulk to other shops', icon: 'lucide:truck' },
  {
    id: 'retail-wholesale',
    title: 'Retail and wholesale',
    detail: 'You do both, with a price for each',
    icon: 'lucide:layers',
  },
  {
    id: 'cafe-restaurant',
    title: 'Cafe or restaurant',
    detail: 'You sell dishes made from ingredients',
    icon: 'lucide:receipt',
  },
  {
    id: 'manufacturing',
    title: 'Manufacturing',
    detail: 'You make products from raw materials',
    icon: 'lucide:package',
  },
  {
    id: 'retail-wholesale-manufacturing',
    title: 'All of these',
    detail: 'You make products and sell them retail and wholesale',
    icon: 'lucide:grid',
  },
];

const STEPS = [
  { title: 'What kind of store is it?', note: 'This sets your prices and stock pages. You can change it later.' },
  {
    title: 'What do you need?',
    note: 'Billing, Stock, Accounts and Reports are always there. Turn off what you do not use.',
  },
  { title: 'Details for your bills', note: 'Only your state is needed now. Add the rest later in Account.' },
];

const STATES = INDIAN_STATES.map((state) => ({ value: state.code, label: state.name, detail: `Code ${state.code}` }));

/** Shown once after sign up: the kind of store, the parts of the app it needs, and what goes on its bills. */
export const SetupScreen: React.FC = () => {
  const { colors, featureFlags, finishSetup, logout, userSession } = useAppStore(
    'colors',
    'featureFlags',
    'finishSetup',
    'logout',
    'userSession',
  );
  const { s } = useStyles();
  const { fail, field } = useFieldErrors();
  const { busy, submit } = useMutation();
  const keyboardHeight = useKeyboardHeight();
  const [{ step, type, flags, details }, { step: setStep, type: setType, flags: setFlags, details: setDetails }] =
    useFields(() => ({
      step: 0,
      type: typed<BusinessTypeId | null>(null),
      flags: featureFlags,
      details: { stateCode: '', phone: '', gstin: '', upiId: '' },
    }));
  const set = (key: keyof typeof details) => (value: string) => setDetails((prev) => ({ ...prev, [key]: value }));

  const goBack = () => {
    if (step > 0) return setStep(step - 1);
    Alert.alert('Leave Setup?', 'You will be logged out. Setup starts again when you log in.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: logout },
    ]);
  };

  // Android's back button does the same as the one at the top
  const latestGoBack = useRef(goBack);
  useEffect(() => {
    latestGoBack.current = goBack;
  });
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      latestGoBack.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  const finish = async () => {
    if (!type) return setStep(0);
    const gstin = details.gstin.trim().toUpperCase();
    if (!details.stateCode) return fail('stateCode', 'Choose your state. It decides which GST you charge.');
    const problem = storeDetailProblem(details);
    if (problem) return fail(problem.field, problem.message);
    const makesItems = BUSINESS_CONFIGS[type].allowManufacturedItems;
    await submit(
      () =>
        finishSetup(
          type,
          { ...flags, enableInventoryBOM: makesItems && flags.enableInventoryBOM },
          {
            gstin,
            stateCode: details.stateCode,
            stateName: INDIAN_STATES.find((state) => state.code === details.stateCode)?.name || 'State',
            phone: details.phone.trim(),
            upiId: details.upiId.trim(),
          },
        ),
      (err) => Alert.alert('Not Saved', err?.message || 'Please try again.'),
    );
  };

  const firstName = userSession?.name.trim().split(/\s+/)[0];
  const isLast = step === STEPS.length - 1;
  const stateField = field('stateCode', set('stateCode'));
  return (
    <SafeAreaView style={[s.fill, s.fillCanvas]}>
      <StatusBar barStyle={colors.statusBarStyle} />
      <KeyboardAwareContainer key={step} style={s.fill} contentContainerStyle={s.screenContent}>
        <View>
          <View style={styles.topBar}>
            <TouchableOpacity style={s.pageBack} onPress={goBack} accessibilityRole="button" accessibilityLabel="Back">
              <IconifyIcon name="lucide:arrow-left" size={18} color={colors.text} />
            </TouchableOpacity>
            <Badge label={`Step ${step + 1} of ${STEPS.length}`} style={styles.stepBadge} />
          </View>
          <View style={styles.progress}>
            {STEPS.map(({ title }, i) => (
              <View key={title} style={[styles.progressPart, i <= step ? s.fillPrimary : s.fillControl]} />
            ))}
          </View>
          {step === 0 && firstName ? <Text style={s.menuDetail}>Welcome, {firstName}</Text> : null}
          <Text style={[styles.title, s.text]} accessibilityRole="header">
            {STEPS[step].title}
          </Text>
          <Text style={s.bodyText}>{STEPS[step].note}</Text>
        </View>

        {step === 0 && (
          <View style={s.gap10} accessibilityRole="radiogroup">
            {TYPES.map((x) => {
              const isChosen = type === x.id;
              return (
                <TouchableOpacity
                  key={x.id}
                  style={[styles.choice, isChosen ? s.fillSelected : [s.fillCard, s.line]]}
                  activeOpacity={0.8}
                  onPress={() => setType(x.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isChosen }}
                >
                  <View style={s.menuIcon}>
                    <IconifyIcon name={x.icon} size={20} color={colors.primary} />
                  </View>
                  <View style={s.fill}>
                    <Text style={s.menuTitle}>{x.title}</Text>
                    <Text style={s.menuDetail}>{x.detail}</Text>
                  </View>
                  {isChosen && <IconifyIcon name="lucide:check-circle-2" size={22} color={colors.primary} />}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {step === 1 && (
          <FeatureSwitches
            flags={flags}
            onChange={(key, on) => setFlags((prev) => ({ ...prev, [key]: on }))}
            hideRecipes={!type || !BUSINESS_CONFIGS[type].allowManufacturedItems}
          />
        )}

        {step === 2 && (
          <Card>
            <SelectField
              label="State *"
              value={details.stateCode}
              options={STATES}
              onChangeText={stateField.onChangeText}
              error={stateField.error}
              helperText="Decides which GST your bills charge"
            />
            <Input
              label="Phone Number (optional)"
              value={details.phone}
              {...field('phone', set('phone'))}
              keyboardType="phone-pad"
            />
            <Input
              label="GSTIN (optional)"
              value={details.gstin}
              {...field('gstin', (value) => {
                set('gstin')(value);
                const state = getGstinState(value);
                if (state) stateField.onChangeText(state);
              })}
              autoCapitalize="characters"
              placeholder="27AAAAA0000A1Z5"
              helperText="No GST number? Leave this empty and your bills will not charge GST."
            />
            <Input
              label="UPI ID (optional)"
              value={details.upiId}
              {...field('upiId', set('upiId'))}
              autoCapitalize="none"
              placeholder="store@upi"
              helperText="Shows a payment QR code when you bill"
              containerStyle={s.mb0}
            />
          </Card>
        )}
      </KeyboardAwareContainer>

      {!keyboardHeight && (
        <View style={[styles.footer, s.fillSurface, s.line]}>
          {step > 0 && <Button title="Back" variant="outline" style={s.fill} onPress={goBack} />}
          <Button
            title={isLast ? 'Open My Store' : 'Continue'}
            style={s.fill}
            disabled={!type || busy}
            onPress={isLast ? finish : () => setStep(step + 1)}
          />
        </View>
      )}
    </SafeAreaView>
  );
};
