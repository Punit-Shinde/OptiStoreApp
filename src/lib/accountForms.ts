import { MIN_PASSWORD_LENGTH } from './localAccount';

interface AccountForm {
  fullName: string;
  storeName: string;
  email: string;
  password: string;
  recoveryCode: string;
  hasAgreed: boolean;
}

interface Problem {
  field: 'fullName' | 'storeName' | 'email' | 'password' | 'recoveryCode' | 'terms';
  message: string;
}

/** Checks of the login, reset and sign up forms, in the order of their fields. Null when all is well. */

const emailProblem = (email: string): Problem | null => {
  if (!email.trim()) return { field: 'email', message: 'Please enter your email address.' };
  if (!/^\S+@\S+\.\S+$/.test(email.trim()))
    return { field: 'email', message: 'Please enter a valid email address, like store@company.com.' };
  return null;
};

const newPasswordProblem = (password: string): Problem | null =>
  password.length < MIN_PASSWORD_LENGTH
    ? { field: 'password', message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` }
    : null;

export function loginProblem({ email, password }: Pick<AccountForm, 'email' | 'password'>): Problem | null {
  return emailProblem(email) ?? (password ? null : { field: 'password', message: 'Please enter your password.' });
}

export function resetProblem({
  email,
  recoveryCode,
  password,
}: Pick<AccountForm, 'email' | 'recoveryCode' | 'password'>): Problem | null {
  const wrongEmail = emailProblem(email);
  if (wrongEmail) return wrongEmail;
  const length = recoveryCode.replace(/[^A-Za-z0-9]/g, '').length;
  if (!length) return { field: 'recoveryCode', message: 'Enter the recovery code you saved when you signed up.' };
  if (length !== 12) return { field: 'recoveryCode', message: 'The recovery code has 12 letters and numbers.' };
  return newPasswordProblem(password);
}

export function signupProblem(form: Omit<AccountForm, 'recoveryCode'>): Problem | null {
  if (!form.fullName.trim()) return { field: 'fullName', message: 'Please enter your name.' };
  if (!form.storeName.trim()) return { field: 'storeName', message: 'Please enter your store name.' };
  return (
    emailProblem(form.email) ??
    newPasswordProblem(form.password) ??
    (form.hasAgreed ? null : { field: 'terms', message: 'Please read and agree to the Terms and Conditions.' })
  );
}
