import * as Crypto from 'expo-crypto';
import { getConfigValue, setConfigValue } from './db';

/** The password lives only on this phone. There is no server account behind it. */
interface LocalAccount {
  email: string;
  name: string;
  role: string;
  /** Profile photo, or the id of a ready-made picture */
  avatar?: string;
  salt: string;
  passwordHash: string;
  recoveryHash: string;
}

const KEY = 'local_account';
const ROUNDS = 500;
export const MIN_PASSWORD_LENGTH = 6;

async function hash(secret: string, salt: string): Promise<string> {
  let digest = `${salt}:${secret}`;
  for (let i = 0; i < ROUNDS; i++) {
    digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${digest}`);
  }
  return digest;
}

const cleanCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

function newRecoveryCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 characters, without lookalikes
  const chars = Array.from(Crypto.getRandomBytes(12), (b) => alphabet[b % 32]).join('');
  return chars.match(/.{4}/g)!.join('-');
}

export async function getLocalAccount(): Promise<LocalAccount | null> {
  const raw = await getConfigValue(KEY);
  return raw ? JSON.parse(raw) : null;
}

/** Saves the account with a new password and returns the recovery code to show once. */
export async function saveLocalAccount(
  who: { email: string; name: string; role: string; avatar?: string },
  password: string,
): Promise<string> {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  const salt = Crypto.randomUUID();
  const recoveryCode = newRecoveryCode();
  const account: LocalAccount = {
    email: who.email.trim(),
    name: who.name,
    role: who.role,
    avatar: who.avatar,
    salt,
    passwordHash: await hash(password, salt),
    recoveryHash: await hash(cleanCode(recoveryCode), salt),
  };
  await setConfigValue(KEY, JSON.stringify(account));
  return recoveryCode;
}

export async function updateLocalAccountDetails(details: {
  name: string;
  role: string;
  avatar?: string;
}): Promise<void> {
  const account = await getLocalAccount();
  if (account) await setConfigValue(KEY, JSON.stringify({ ...account, ...details }));
}

const sameEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export async function checkPassword(account: LocalAccount, email: string, password: string): Promise<boolean> {
  return sameEmail(account.email, email) && (await hash(password, account.salt)) === account.passwordHash;
}

export async function checkRecoveryCode(account: LocalAccount, email: string, code: string): Promise<boolean> {
  return sameEmail(account.email, email) && (await hash(cleanCode(code), account.salt)) === account.recoveryHash;
}
