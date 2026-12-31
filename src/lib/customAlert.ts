import type { IconifyName } from '../components/ui/IconifyIcon';

export interface AlertButton {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive' | 'outline' | 'primary';
  icon?: IconifyName;
}

export interface AlertOptions {
  title: string;
  message?: string;
  /** Shown large above the message, and can be selected to copy */
  code?: string;
  type?: 'info' | 'warning' | 'error' | 'danger' | 'success' | 'image' | 'custom';
  icon?: IconifyName;
  buttons?: AlertButton[];
  cancelable?: boolean;
}

type AlertListener = (alert: AlertOptions | null) => void;
let alertListener: AlertListener | null = null;

export const customAlert = {
  show: (options: AlertOptions) => {
    if (alertListener) {
      alertListener(options);
    }
  },
  hide: () => {
    if (alertListener) {
      alertListener(null);
    }
  },
  subscribe: (listener: AlertListener) => {
    alertListener = listener;
    return () => {
      if (alertListener === listener) {
        alertListener = null;
      }
    };
  },
  /**
   * Universal drop-in replacement for Alert.alert
   * @param title Alert title
   * @param message Alert message body
   * @param buttons Action buttons array
   * @param options Additional options (cancelable, type)
   */
  alert: (
    title: string,
    message?: string,
    buttons?: {
      text: string;
      onPress?: () => void;
      style?: 'default' | 'cancel' | 'destructive' | 'outline' | 'primary';
      icon?: IconifyName;
    }[],
    options?: { cancelable?: boolean; type?: 'info' | 'warning' | 'error' | 'danger' | 'success' | 'image' },
  ) => {
    // Auto-detect semantic alert type if not explicitly provided
    let type = options?.type;
    if (!type) {
      const lowerTitle = (title || '').toLowerCase();
      const lowerMsg = (message || '').toLowerCase();
      const hasDestructiveBtn = buttons?.some((b) => b.style === 'destructive');

      if (
        hasDestructiveBtn ||
        lowerTitle.includes('delete') ||
        lowerTitle.includes('remove') ||
        lowerTitle.includes('clear') ||
        lowerTitle.includes('failed') ||
        lowerTitle.includes('error') ||
        lowerMsg.includes('error') ||
        lowerMsg.includes('failed')
      ) {
        type = 'danger';
      } else if (
        lowerTitle.includes('mismatch') ||
        lowerTitle.includes('warning') ||
        lowerTitle.includes('invalid') ||
        lowerTitle.includes('required') ||
        lowerTitle.includes('empty') ||
        lowerTitle.includes('permission') ||
        lowerMsg.includes('required') ||
        lowerMsg.includes('mismatch')
      ) {
        type = 'warning';
      } else if (
        lowerTitle.includes('saved') ||
        lowerTitle.includes('success') ||
        lowerTitle.includes('loaded') ||
        lowerTitle.includes('copied') ||
        lowerTitle.includes('added') ||
        lowerTitle.includes('created') ||
        lowerTitle.includes('changed') ||
        lowerTitle.includes('opened')
      ) {
        type = 'success';
      } else if (
        lowerTitle.includes('image') ||
        lowerTitle.includes('photo') ||
        lowerTitle.includes('gallery') ||
        lowerTitle.includes('camera')
      ) {
        type = 'image';
      } else {
        type = 'info';
      }
    }

    const formattedButtons: AlertButton[] =
      buttons && buttons.length > 0
        ? buttons.map((b) => ({
            text: b.text,
            onPress: b.onPress,
            style: b.style,
            icon: b.icon,
          }))
        : [{ text: 'OK', style: 'default' }];

    customAlert.show({
      title,
      message,
      type,
      buttons: formattedButtons,
      cancelable: options?.cancelable ?? true,
    });
  },
};

/** Shorthand alias */
export const showAlert = customAlert.alert;
