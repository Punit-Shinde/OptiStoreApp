import { Linking } from 'react-native';
import { customAlert as Alert } from './customAlert';
import { shareText } from './shareSummary';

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
    Alert.alert('Wrong Phone Number', 'The phone number must have at least 10 digits.');
    return false;
  }

  const formattedBalance = amountRupees.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const upiNotice = upiId ? `Please pay by UPI to:\n*${upiId.trim()}*` : 'Please pay when you can.';

  const messageText =
    `*Payment Reminder from ${tradeName}*\n\n` +
    `Namaste ${customerName},\n` +
    `Your udhar with us is *₹${formattedBalance}*.\n` +
    `${upiNotice}\n\n` +
    `Thank you!`;

  const encodedText = encodeURIComponent(messageText);
  const waMeUrl = `https://wa.me/91${cleanPhone}?text=${encodedText}`;
  const whatsappUrl = `whatsapp://send?phone=91${cleanPhone}&text=${encodedText}`;
  const fallbackSmsUrl = `sms:+91${cleanPhone}?body=${encodedText}`;

  try {
    const canOpenWhatsApp = await Linking.canOpenURL('whatsapp://send').catch(() => false);
    if (canOpenWhatsApp) {
      await Linking.openURL(whatsappUrl);
      return true;
    }
    const canOpenWeb = await Linking.canOpenURL(waMeUrl).catch(() => false);
    if (canOpenWeb) {
      await Linking.openURL(waMeUrl);
      return true;
    }
    await Linking.openURL(fallbackSmsUrl);
    return true;
  } catch (err: any) {
    console.error('[Messaging] Deep link failed:', err);
    try {
      await Linking.openURL(fallbackSmsUrl);
      return true;
    } catch {
      Alert.alert('Something Went Wrong', 'Could not open WhatsApp or SMS.');
      return false;
    }
  }
}

/**
 * Opens WhatsApp with a reorder message for the supplier, or the share sheet if no usable number is saved
 */
export async function sendReorderRequest(params: {
  productName: string;
  sku: string;
  tradeName: string;
  supplier?: { name: string; phone: string };
}): Promise<void> {
  const { productName, sku, tradeName, supplier } = params;
  const message =
    `*Order from ${tradeName}*\n\n` +
    `${supplier ? `Namaste ${supplier.name},\n` : ''}` +
    `We need more of: ${productName} (SKU: ${sku}).\n` +
    'Please share the price and delivery date.';
  await sendOrder(supplier?.phone || '', message);
}

/** Opens WhatsApp with this order, or the share sheet if the number cannot be used. Nothing is sent by itself. */
export async function sendOrder(rawPhone: string, message: string): Promise<void> {
  const phone = cleanIndianPhoneNumber(rawPhone);
  if (phone.length === 10) {
    try {
      await Linking.openURL(`https://wa.me/91${phone}?text=${encodeURIComponent(message)}`);
      return;
    } catch (err) {
      console.warn('[Messaging] Could not open WhatsApp for reorder:', err);
    }
  }
  await shareText(message);
}

/**
 * Sends the bill via WhatsApp or native SMS
 */
export async function sendInvoiceWhatsApp(params: {
  customerName: string;
  phone?: string;
  invoiceNumber: string;
  date: string;
  totalAmount: number;
  tradeName: string;
  paymentMethod: string;
  items: { name: string; quantity: number; price: number }[];
  upiId?: string;
  isTaxInvoice: boolean;
}): Promise<boolean> {
  const { customerName, phone, invoiceNumber, date, totalAmount, tradeName, paymentMethod, items, upiId } = params;

  if (!phone) {
    Alert.alert('No Phone Number', 'This bill has no customer phone number.');
    return false;
  }

  const cleanPhone = cleanIndianPhoneNumber(phone);
  if (!cleanPhone || cleanPhone.length < 10) {
    Alert.alert('Wrong Phone Number', 'The phone number must have at least 10 digits.');
    return false;
  }

  const formattedTotal = totalAmount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const itemsListText = items
    .slice(0, 8)
    .map((item) => `• ${item.name} x${item.quantity} - ₹${(item.price * item.quantity).toFixed(2)}`)
    .join('\n');

  const moreItemsText = items.length > 8 ? `\n...and ${items.length - 8} more items` : '';

  const messageText =
    `🧾 *${params.isTaxInvoice ? 'Tax Invoice' : 'Bill'} - ${tradeName}*\n\n` +
    `Namaste ${customerName},\n` +
    `Thank you for shopping with us! Here is your bill:\n\n` +
    `*Bill No:* #${invoiceNumber}\n` +
    `*Date:* ${date}\n` +
    `*Paid by:* ${paymentMethod}\n\n` +
    `*Items:*\n${itemsListText}${moreItemsText}\n\n` +
    `*Total:* ₹${formattedTotal}\n\n` +
    (upiId ? `Our UPI ID: *${upiId}*\n\n` : '') +
    `Please visit again.`;

  const encodedText = encodeURIComponent(messageText);
  const whatsappUrl = `whatsapp://send?phone=91${cleanPhone}&text=${encodedText}`;
  const fallbackSmsUrl = `sms:+91${cleanPhone}?body=${encodedText}`;

  try {
    const canOpenWhatsApp = await Linking.canOpenURL('whatsapp://send');
    if (canOpenWhatsApp) {
      await Linking.openURL(whatsappUrl);
      return true;
    } else {
      // Android can hide that WhatsApp is installed, but its web link still opens the app
      const waMeUrl = `https://wa.me/91${cleanPhone}?text=${encodedText}`;
      if (await Linking.canOpenURL(waMeUrl).catch(() => false)) {
        await Linking.openURL(waMeUrl);
        return true;
      }
      const canOpenSms = await Linking.canOpenURL(fallbackSmsUrl);
      if (canOpenSms) {
        await Linking.openURL(fallbackSmsUrl);
        return true;
      } else {
        Alert.alert('Message Not Sent', 'Could not open WhatsApp or SMS on this phone.');
        return false;
      }
    }
  } catch (err: any) {
    console.error('[Messaging] Invoice share failed:', err);
    try {
      await Linking.openURL(fallbackSmsUrl);
      return true;
    } catch {
      Alert.alert('Something Went Wrong', 'Could not open WhatsApp or SMS.');
      return false;
    }
  }
}
