import * as Crypto from 'expo-crypto';
import { getConfigValue, setConfigValue, setConfigValues } from './db';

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

export const ACCOUNT_KEY = 'local_account';
/** Kept until the owner says it is saved. Never part of a backup. */
export const UNSAVED_CODE = 'recovery_code_unsaved';
const TRIES = 'login_tries';
export const MIN_PASSWORD_LENGTH = 6;

const sha256 = (text: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);

/** Accounts made before the slow hash below */
async function oldHash(secret: string, salt: string): Promise<string> {
  let digest = `${salt}:${secret}`;
  for (let i = 0; i < 500; i++) digest = await sha256(`${salt}:${digest}`);
  return digest;
}

const SLOW = 'v2:';
/**
 * Makes each guess slow. The phone hashes 16 MB of text in 64 long pieces,
 * because many short calls cost the app more time than they cost an attacker.
 */
async function hash(secret: string, salt: string): Promise<string> {
  let digest = await sha256(`${salt}:${secret}`);
  for (let i = 0; i < 64; i++) digest = await sha256(`${salt}:${digest}:`.repeat(2500));
  return SLOW + digest;
}

const matches = async (secret: string, salt: string, saved: string) =>
  (await (saved.startsWith(SLOW) ? hash : oldHash)(secret, salt)) === saved;

const FREE_TRIES = 5;
const LONGEST_WAIT = 15 * 60_000;

/** Runs a check of a password or code. After five wrong ones each new try has to wait, longer every time. */
async function limitTries(check: () => Promise<boolean>): Promise<boolean> {
  const saved = await getConfigValue(TRIES);
  const { count, at } = saved ? (JSON.parse(saved) as { count: number; at: number }) : { count: 0, at: 0 };
  const wait = count < FREE_TRIES ? 0 : Math.min(LONGEST_WAIT, 30_000 * 2 ** (count - FREE_TRIES));
  const now = Date.now();
  // The phone's clock was set back. Start the wait again, or it could last for days.
  if (at > now) await setConfigValue(TRIES, JSON.stringify({ count, at: now }));
  const seconds = Math.ceil((Math.min(at, now) + wait - now) / 1000);
  if (seconds > 0) {
    const minutes = Math.ceil(seconds / 60);
    const time = seconds < 60 ? `${seconds} seconds` : minutes === 1 ? '1 minute' : `${minutes} minutes`;
    throw new Error(`Too many wrong tries. Please wait ${time}, then try again.`);
  }
  const isRight = await check();
  await setConfigValue(TRIES, isRight ? '' : JSON.stringify({ count: count + 1, at: Date.now() }));
  return isRight;
}

const cleanCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

function newRecoveryCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 characters, without lookalikes
  const chars = Array.from(Crypto.getRandomBytes(12), (b) => alphabet[b % 32]).join('');
  return chars.match(/.{4}/g)!.join('-');
}

export async function getLocalAccount(): Promise<LocalAccount | null> {
  const raw = await getConfigValue(ACCOUNT_KEY);
  return raw ? JSON.parse(raw) : null;
}

/** Saves the account with a new password, a new recovery code and anything in `also`: all of it or nothing. */
export async function saveLocalAccount(
  who: { email: string; name: string; role: string; avatar?: string },
  password: string,
  also: Record<string, string> = {},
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
  await setConfigValues({ ...also, [ACCOUNT_KEY]: JSON.stringify(account), [UNSAVED_CODE]: recoveryCode });
  return recoveryCode;
}

export async function updateLocalAccountDetails(details: {
  name: string;
  role: string;
  avatar?: string;
}): Promise<void> {
  const account = await getLocalAccount();
  if (account) await setConfigValue(ACCOUNT_KEY, JSON.stringify({ ...account, ...details }));
}

const sameEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const checkPassword = (account: LocalAccount, email: string, password: string): Promise<boolean> =>
  limitTries(async () => {
    const isRight = sameEmail(account.email, email) && (await matches(password, account.salt, account.passwordHash));
    if (isRight && !account.passwordHash.startsWith(SLOW)) {
      const passwordHash = await hash(password, account.salt);
      await setConfigValue(ACCOUNT_KEY, JSON.stringify({ ...account, passwordHash }));
    }
    return isRight;
  });

export const checkRecoveryCode = (account: LocalAccount, email: string, code: string): Promise<boolean> =>
  limitTries(
    async () => sameEmail(account.email, email) && (await matches(cleanCode(code), account.salt, account.recoveryHash)),
  );
