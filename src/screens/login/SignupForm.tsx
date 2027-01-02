import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { TermsText } from '../../components/TermsText';
import { Button } from '../../components/ui/Button';
import { CheckRow } from '../../components/ui/CheckRow';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Notice } from '../../components/ui/Notice';
import { Text } from '../../components/ui/Text';
import { signupProblem } from '../../lib/accountForms';
import { DEFAULT_BUSINESS_PROFILE, useAppStore } from '../../lib/store';
import { useFieldErrors } from '../../lib/useFieldErrors';
import { useFields } from '../../stores/useFields';
import { useMutation } from '../../stores/useMutation';
import { HIT_SLOP } from '../../styles/global';
import { loginStyles as styles } from '../../styles/screens/login';
import { useStyles } from '../../styles/useStyles';
import { PasswordField } from './PasswordField';

interface Props {
  visible: boolean;
  onClose: () => void;
}

/** Makes the account on this phone. What was typed stays while the terms are read or the form is closed. */
export const SignupForm: React.FC<Props> = ({ visible, onClose }) => {
  const { signup, hasStore, businessProfile } = useAppStore('signup', 'hasStore', 'businessProfile');
  const { s } = useStyles();
  const [
    { fullName, newStoreName, email, password, hasAgreed, readingTerms, formError },
    {
      fullName: setFullName,
      newStoreName: setNewStoreName,
      email: setEmail,
      password: setPassword,
      hasAgreed: setHasAgreed,
      readingTerms: setReadingTerms,
      formError: setFormError,
    },
  ] = useFields(() => ({
    fullName: '',
    newStoreName: '',
    email: '',
    password: '',
    hasAgreed: false,
    // The terms open inside this form, because iOS cannot show one popup over another
    readingTerms: false,
    formError: '',
  }));
  const { fail, field } = useFieldErrors(visible);
  const { busy, submit } = useMutation();
  // A restored store keeps its name, if it was ever given one
  const { tradeName } = businessProfile;
  const keepsName = hasStore && !!tradeName && tradeName !== DEFAULT_BUSINESS_PROFILE.tradeName;
  const storeName = keepsName ? tradeName : newStoreName;

  const agree = (agreed: boolean) => {
    setHasAgreed(agreed);
    terms.onChangeText('');
  };
  const terms = field('terms', () => undefined);

  // Returns the save, so the button locks at the first tap
  const save = () => {
    setFormError('');
    const problem = signupProblem({ fullName, storeName, email, password, hasAgreed });
    if (problem) return fail(problem.field, problem.message);
    return submit(
      () => signup(email, fullName, storeName, password),
      (err) => setFormError(err?.message || 'Something went wrong. Please try again.'),
    );
  };

  return (
    <Modal
      visible={visible}
      title={readingTerms ? 'Terms and Conditions' : 'Create OptiStore Account'}
      onClose={() => (readingTerms ? setReadingTerms(false) : onClose())}
    >
      {readingTerms ? (
        <>
          <TermsText />
          <Button
            title="I Agree"
            onPress={() => {
              agree(true);
              setReadingTerms(false);
            }}
            style={s.mt16}
          />
        </>
      ) : (
        <View style={styles.modalBody}>
          <Text style={[styles.modalSubtitle, s.textMuted]}>
            {hasStore
              ? 'Your store is ready. Choose the email and password to open it on this phone.'
              : 'Set up your store on this phone and start billing in a minute.'}
          </Text>
          <Input
            label="Full Name *"
            placeholder="Example: Rajesh Sharma"
            value={fullName}
            {...field('fullName', setFullName)}
          />
          {!keepsName && (
            <Input
              label="Store Name *"
              placeholder="Example: Sharma General Store"
              value={newStoreName}
              {...field('storeName', setNewStoreName)}
            />
          )}
          <Input
            label="Email Address *"
            placeholder="Example: manager@store.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            {...field('email', setEmail)}
          />
          <PasswordField
            label="Password * (at least 6 characters)"
            value={password}
            {...field('password', setPassword)}
          />
          <CheckRow
            label="I agree to the Terms and Conditions, and to my store data being saved on this phone."
            checked={hasAgreed}
            onChange={agree}
          />
          {terms.error ? (
            <Text style={[s.fieldError, s.mb8]} accessibilityLiveRegion="polite">
              {terms.error}
            </Text>
          ) : null}
          <TouchableOpacity
            style={styles.termsLink}
            hitSlop={HIT_SLOP}
            onPress={() => setReadingTerms(true)}
            accessibilityRole="button"
          >
            <Text style={s.linkText}>Read the Terms and Conditions</Text>
          </TouchableOpacity>
          {formError ? <Notice tone="danger" text={formError} /> : null}
          <Button
            title={busy ? 'Please wait...' : 'Create Store Account'}
            disabled={busy}
            onPress={save}
            style={s.mt8}
          />
        </View>
      )}
    </Modal>
  );
};
