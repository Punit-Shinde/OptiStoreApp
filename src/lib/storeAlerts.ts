/** What needs attention in the store, as phone notifications. No phone code here, so it can be tested. */

export const BACKUP_EVERY_MS = 48 * 60 * 60 * 1000;

const ALERT_IDS = ['alert-stock', 'alert-upi', 'alert-backup'] as const;
export type StoreAlertId = (typeof ALERT_IDS)[number];

export interface StoreAlert {
  id: StoreAlertId;
  title: string;
  body: string;
  /** Adds to the number on the app icon */
  count: number;
}

export interface StoreNeeds {
  lowStock: string[];
  pendingBills: number;
  backupOverdue: boolean;
}

export const BACKUP_ALERT: StoreAlert = {
  id: 'alert-backup',
  title: 'Backup is overdue',
  body: 'Back up now, so your store data is safe if this phone is lost.',
  count: 1,
};

export function describeAlerts({ lowStock, pendingBills, backupOverdue }: StoreNeeds): StoreAlert[] {
  const alerts: StoreAlert[] = [];
  if (lowStock.length) {
    const named = lowStock.slice(0, 3).join(', ');
    alerts.push({
      id: 'alert-stock',
      title: `${lowStock.length} ${lowStock.length === 1 ? 'item is' : 'items are'} low on stock`,
      body: lowStock.length > 3 ? `${named} and ${lowStock.length - 3} more` : named,
      count: lowStock.length,
    });
  }
  if (pendingBills) {
    alerts.push({
      id: 'alert-upi',
      title: `${pendingBills} UPI ${pendingBills === 1 ? 'bill is' : 'bills are'} not marked paid`,
      body: 'Check that the money came in, then mark it paid.',
      count: pendingBills,
    });
  }
  if (backupOverdue) alerts.push(BACKUP_ALERT);
  return alerts;
}

/** The text last sent for each alert, and the day it was sent */
export interface SentAlerts {
  day: string;
  texts: Partial<Record<StoreAlertId, string>>;
}

/** One swiped away comes back only when it changes, or the next day. */
export function planAlerts(sent: SentAlerts | null, alerts: StoreAlert[], day: string) {
  const before = sent?.day === day ? sent.texts : {};
  const texts = Object.fromEntries(alerts.map((a) => [a.id, `${a.title}\n${a.body}`])) as SentAlerts['texts'];
  return {
    show: alerts.filter((a) => before[a.id] !== texts[a.id]),
    // All of them, as the backup reminder can also show itself while the app is closed
    remove: ALERT_IDS.filter((id) => !(id in texts)),
    next: { day, texts } satisfies SentAlerts,
  };
}

/** When the backup reminder rings with the app closed: from 9 am to 9 pm only. */
export function backupReminderTime(dueAt: number): Date {
  const at = new Date(dueAt);
  if (at.getHours() >= 21) at.setDate(at.getDate() + 1);
  if (at.getHours() >= 21 || at.getHours() < 9) at.setHours(10, 0, 0, 0);
  return at;
}
