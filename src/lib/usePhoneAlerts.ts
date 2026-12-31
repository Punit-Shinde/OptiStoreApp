import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { clearPhoneAlerts, onPhoneAlertTap, PHONE_ALERTS_SUPPORTED, showPhoneAlerts } from './phoneAlerts';
import { describeAlerts, type StoreNeeds } from './storeAlerts';

/** Several changes at once, such as a bill with many items, become one update */
const WAIT_MS = 1500;

interface Options extends StoreNeeds {
  /** False when logged out or switched off: everything is removed */
  on: boolean;
  /** True while something else has the screen, such as the first-time guide */
  wait: boolean;
  /** When the backup will be overdue. Null when it already is. */
  backupDueAt: number | null;
  onOpen: () => void;
}

export function usePhoneAlerts({ on, wait, backupDueAt, onOpen, lowStock, pendingBills, backupOverdue }: Options) {
  const [opened, setOpened] = useState(0);
  const open = useRef(onOpen);
  useEffect(() => {
    open.current = onOpen;
  });

  // Opening the app on a new day shows what is still open
  useEffect(() => {
    if (!PHONE_ALERTS_SUPPORTED) return;
    const sub = AppState.addEventListener('change', (state) => state === 'active' && setOpened((n) => n + 1));
    return () => sub.remove();
  }, []);

  const needs = JSON.stringify({ lowStock, pendingBills, backupOverdue });
  useEffect(() => {
    if (!PHONE_ALERTS_SUPPORTED || (on && wait)) return;
    const timer = setTimeout(
      () => (on ? showPhoneAlerts(describeAlerts(JSON.parse(needs)), backupDueAt) : clearPhoneAlerts()),
      WAIT_MS,
    );
    return () => clearTimeout(timer);
  }, [on, wait, needs, backupDueAt, opened]);

  useEffect(() => {
    if (!on || wait) return;
    return onPhoneAlertTap(() => open.current());
  }, [on, wait]);
}
