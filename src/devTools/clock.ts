import { Platform } from 'react-native';
import { reloadAppAsync } from 'expo';
import Storage from 'expo-sqlite/kv-store';
import { TEST_TOOLS_ALLOWED } from './flags';

/**
 * Test date. The app reads the time through new Date() and Date.now(), so replacing the global Date
 * before anything else loads moves the whole app to another day. Only the day moves: the time of day
 * stays real. A change is saved and the app restarts, so every screen starts from the new day.
 */
const KEY = 'optistore_test_days';
const DAY = 86_400_000;
const RealDate: DateConstructor = Date;

const isWeb = Platform.OS === 'web';
const web = globalThis as any;

function readDays(): number {
  try {
    const saved = isWeb ? web.localStorage.getItem(KEY) : Storage.getItemSync(KEY);
    return Math.trunc(Number(saved)) || 0;
  } catch (err) {
    console.warn('[clock] Could not read the test date:', err);
    return 0;
  }
}

let shiftedDays = 0;
/** Days between the real today and the app's today */
export const getShiftedDays = (): number => shiftedDays;

export function installTestDate(): void {
  if (!TEST_TOOLS_ALLOWED || globalThis.Date !== RealDate) return;
  shiftedDays = readDays();
  if (!shiftedDays) return;
  const now = () => RealDate.now() + shiftedDays * DAY;
  const TestDate: DateConstructor = new Proxy(RealDate, {
    construct: (target, args, newTarget) =>
      Reflect.construct(target, args.length ? args : [now()], newTarget === TestDate ? target : newTarget),
    apply: () => new RealDate(now()).toString(),
    get: (target, prop) => (prop === 'now' ? now : Reflect.get(target, prop, target)),
  });
  globalThis.Date = TestDate;
}

/** Days from the real today to a YYYY-MM-DD date */
export function daysFromToday(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  const today = new RealDate();
  return Math.round(
    (RealDate.UTC(y, m - 1, d) - RealDate.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / DAY,
  );
}

export async function restartApp(): Promise<void> {
  if (isWeb) web.location.reload();
  else await reloadAppAsync('Test tools');
}

/** 0 goes back to the real date */
export async function setTestDate(days: number): Promise<void> {
  if (isWeb) web.localStorage.setItem(KEY, String(days));
  else Storage.setItemSync(KEY, String(days));
  await restartApp();
}
