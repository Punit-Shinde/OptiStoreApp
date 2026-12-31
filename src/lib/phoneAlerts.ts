import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';
import { getConfigValue, setConfigValue } from './db';
import { BACKUP_ALERT, backupReminderTime, planAlerts, type StoreAlert } from './storeAlerts';
import { lightColors } from '../styles/global';
import { localDateString } from './utils';

/** Expo Go on Android crashes when this package loads, and a browser has no status bar. */
export const PHONE_ALERTS_SUPPORTED = Platform.OS !== 'web' && !(Platform.OS === 'android' && isRunningInExpoGo());

const CHANNEL = 'store-alerts';
const BACKUP_CHANNEL = 'backup-reminder';
const COLOR = lightColors.assistantFill;

let api: typeof import('expo-notifications') | null = null;

function getApi() {
  if (!PHONE_ALERTS_SUPPORTED) return null;
  if (!api) {
    // Not imported at the top, as it must not load in Expo Go
    api = require('expo-notifications') as typeof import('expo-notifications');
    // With the app open they go quietly to the status bar, without covering the bill
    api.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: false,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: true,
      }),
    });
  }
  return api;
}

async function createChannels(n: NonNullable<ReturnType<typeof getApi>>) {
  if (Platform.OS !== 'android') return;
  await n.setNotificationChannelAsync(CHANNEL, {
    name: 'Stock and bills',
    importance: n.AndroidImportance.LOW,
    showBadge: true,
  });
  await n.setNotificationChannelAsync(BACKUP_CHANNEL, {
    name: 'Backup reminder',
    importance: n.AndroidImportance.DEFAULT,
    showBadge: true,
  });
}

/** Asks for permission. Android shows its own question, and only when a channel exists. */
export async function allowPhoneAlerts(): Promise<boolean> {
  const n = getApi();
  if (!n) return false;
  await createChannels(n);
  if ((await n.getPermissionsAsync()).granted) return true;
  await setConfigValue('phone_alerts_asked', '1');
  return (await n.requestPermissionsAsync()).granted;
}

async function show(alerts: StoreAlert[], backupDueAt: number | null, tr: (text: string) => string) {
  const n = getApi();
  if (!n) return;
  await createChannels(n);
  if (!(await n.getPermissionsAsync()).granted) {
    if ((await getConfigValue('phone_alerts_asked')) || !(await allowPhoneAlerts())) return;
  }

  const saved = await getConfigValue('phone_alerts_sent');
  const plan = planAlerts(saved ? JSON.parse(saved) : null, alerts, localDateString());
  for (const id of plan.remove) await n.dismissNotificationAsync(id);
  await n.cancelScheduledNotificationAsync(BACKUP_ALERT.id);
  for (const { id, title, body, count } of plan.show) {
    await n.scheduleNotificationAsync({
      identifier: id,
      content: { title, body, badge: count, color: COLOR },
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null,
    });
  }
  if (backupDueAt && !alerts.some((a) => a.id === BACKUP_ALERT.id)) {
    await n.scheduleNotificationAsync({
      identifier: BACKUP_ALERT.id,
      content: { title: tr(BACKUP_ALERT.title), body: tr(BACKUP_ALERT.body), badge: 1, color: COLOR, sound: true },
      trigger: {
        type: n.SchedulableTriggerInputTypes.DATE,
        date: backupReminderTime(backupDueAt),
        channelId: BACKUP_CHANNEL,
      },
    });
  }
  await n.setBadgeCountAsync(alerts.reduce((sum, a) => sum + a.count, 0));
  await setConfigValue('phone_alerts_sent', JSON.stringify(plan.next));
}

async function clear() {
  const n = getApi();
  if (!n) return;
  await n.cancelAllScheduledNotificationsAsync();
  await n.dismissAllNotificationsAsync();
  await n.setBadgeCountAsync(0);
  await setConfigValue('phone_alerts_sent', '');
}

// One at a time, so a slow update cannot undo a newer one
let queue: Promise<void> = Promise.resolve();
const inTurn = (work: () => Promise<void>) => {
  queue = queue.then(work).catch((err) => console.warn('[phoneAlerts] Could not update notifications:', err));
  return queue;
};

/** Matches the status bar and the app icon to what needs attention now */
export const showPhoneAlerts = (
  alerts: StoreAlert[],
  backupDueAt: number | null,
  tr: (text: string) => string = (text) => text,
) =>
  inTurn(() =>
    show(
      alerts.map((a) => ({ ...a, title: tr(a.title), body: tr(a.body) })),
      backupDueAt,
      tr,
    ),
  );

/** Removes them all: logged out, or switched off */
export const clearPhoneAlerts = () => inTurn(clear);

/** Runs when a notification is tapped, also the one that opened the app */
export function onPhoneAlertTap(open: () => void): () => void {
  const n = getApi();
  if (!n) return () => undefined;
  const handle = () => {
    n.clearLastNotificationResponse();
    open();
  };
  if (n.getLastNotificationResponse()) handle();
  const sub = n.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}
