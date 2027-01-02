import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Notice } from '../../components/ui/Notice';
import { Text } from '../../components/ui/Text';
import { loginProblem, resetProblem } from '../../lib/accountForms';
import { useAppStore } from '../../lib/store';
import { useFieldErrors } from '../../lib/useFieldErrors';
import { useFields } from '../../stores/useFields';
import { useMutation } from '../../stores/useMutation';
import { loginStyles as styles } from '../../styles/screens/login';
import { useStyles } from '../../styles/useStyles';
import { PasswordField } from './PasswordField';

/** Log in, or set a new password with the recovery code */
export const LoginForm: React.FC = () => {
  const { login, resetPassword } = useAppStore('login', 'resetPassword');
  const { s } = useStyles();
  const [
    { email, password, recoveryCode, isResetting, formError },
    {
      email: setEmail,
      password: setPassword,
      recoveryCode: setRecoveryCode,
      isResetting: setIsResetting,
      formError: setFormError,
    },
  ] = useFields(() => ({ email: '', password: '', recoveryCode: '', isResetting: false, formError: '' }));
  const { fail, field } = useFieldErrors(isResetting);
  const { busy, submit } = useMutation();

  // Returns the save, so the button locks at the first tap
  const save = () => {
    setFormError('');
    const problem = isResetting ? resetProblem({ email, recoveryCode, password }) : loginProblem({ email, password });
    if (problem) return fail(problem.field, problem.message);
    return submit(
      () => (isResetting ? resetPassword(email, recoveryCode, password) : login(email, password)),
      (err) => setFormError(err?.message || 'Something went wrong. Please try again.'),
    );
  };

  return (
    <View style={styles.modalBody}>
      <Text style={[styles.modalSubtitle, s.textMuted]}>
        {isResetting
          ? 'Enter the recovery code you saved when you signed up, and choose a new password.'
          : 'Enter the email and password you chose on this phone.'}
      </Text>
      <Input
        label="Email Address *"
        placeholder="Example: store@company.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        value={email}
        {...field('email', setEmail)}
      />
      {isResetting && (
        <Input
          label="Recovery Code *"
          placeholder="XXXX-XXXX-XXXX"
          autoCapitalize="characters"
          autoCorrect={false}
          value={recoveryCode}
          {...field('recoveryCode', setRecoveryCode)}
        />
      )}
      <PasswordField
        label={isResetting ? 'New Password * (at least 6 characters)' : 'Password *'}
        value={password}
        {...field('password', setPassword)}
      />
      {formError ? <Notice tone="danger" text={formError} /> : null}

      <Button
        title={busy ? 'Please wait...' : isResetting ? 'Set New Password' : 'Log In to Store'}
        disabled={busy}
        onPress={save}
        style={s.mt8}
      />
      <TouchableOpacity
        style={styles.infoLinkBtn}
        disabled={busy}
        onPress={() => {
          setFormError('');
          setPassword('');
          setIsResetting(!isResetting);
        }}
        accessibilityRole="button"
      >
        <Text style={[styles.infoLinkText, s.textPrimary]}>{isResetting ? 'Back to Log In' : 'Forgot Password?'}</Text>
      </TouchableOpacity>
    </View>
  );
};
