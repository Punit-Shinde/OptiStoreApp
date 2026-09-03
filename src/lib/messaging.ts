import { Linking, Alert } from 'react-native';

export interface KhataReminderParams {
  customerName: string;
  phone: string;
  balanceRupees: number;
  tradeName: string;
  upiId?: string;
}

/**
 * Cleans phone number to isolate 10-digit Indian mobile number
 */
export function cleanIndianPhoneNumber(rawPhone: string): string {
  // Remove all non-numeric characters
  let digits = rawPhone.replace(/\D/g, '');

  // Strip leading 0 or 91
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  return digits;
}

/**
 * Sends a WhatsApp payment reminder or falls back to native SMS
 */
export async function sendKhataReminderWhatsApp(params: {
  customerName: string;
  phone: string;
  amountRupees: number;
  tradeName: string;
  upiId?: string;
}): Promise<boolean> {
  const { customerName, phone, amountRupees, tradeName, upiId } = params;

  const cleanPhone = cleanIndianPhoneNumber(phone);
  if (!cleanPhone || cleanPhone.length < 10) {
    Alert.alert('Invalid Phone Number', 'Customer phone number must contain at least 10 valid digits.');
    return false;
  }

  const formattedBalance = amountRupees.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const upiNotice = upiId
    ? `Kindly clear the due balance via UPI to our registered ID:\n*${upiId.trim()}*`
    : 'Kindly clear the due balance at your earliest convenience.';

  const messageText =
    `*Payment Reminder from ${tradeName}*\n\n` +
    `Namaste ${customerName},\n` +
    `Your outstanding credit balance is *₹${formattedBalance}*.\n` +
    `${upiNotice}\n\n` +
    `Thank you!`;

  const encodedText = encodeURIComponent(messageText);
  const whatsappUrl = `whatsapp://send?phone=91${cleanPhone}&text=${encodedText}`;
  const fallbackSmsUrl = `sms:+91${cleanPhone}?body=${encodedText}`;

  try {
    const canOpenWhatsApp = await Linking.canOpenURL('whatsapp://send');
    if (canOpenWhatsApp) {
      await Linking.openURL(whatsappUrl);
      return true;
    } else {
      // Fallback to SMS
      const canOpenSms = await Linking.canOpenURL(fallbackSmsUrl);
      if (canOpenSms) {
        await Linking.openURL(fallbackSmsUrl);
        return true;
      } else {
        Alert.alert(
          'Messaging App Not Available',
          'Neither WhatsApp nor SMS app could be launched on this device.'
        );
        return false;
      }
    }
  } catch (err: any) {
    console.error('[Messaging] Deep link failed:', err);
    // Fallback attempt
    try {
      await Linking.openURL(fallbackSmsUrl);
      return true;
    } catch {
      Alert.alert('Error', 'Unable to launch messaging service.');
      return false;
    }
  }
}
