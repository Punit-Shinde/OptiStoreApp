import { customAlert as Alert } from './customAlert';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import type { BusinessProfile, Invoice } from './store';
import { chargesGst, getBillGstin, isTaxInvoice } from './taxEngine';
import { localDateString } from './utils';

export type PaperWidth = '58mm' | '80mm';
export type PrinterInterface = 'bluetooth' | 'network' | 'usb';
export type RupeeSymbolMode = 'wpc1252' | 'fallback_rs';

export interface PrinterConfig {
  paperWidth: PaperWidth;
  columnWidth: 32 | 48;
  interfaceType: PrinterInterface;
  targetIdentifier: string; // Bluetooth MAC Address or Network IP
  autoCut: boolean;
  rupeeSymbolMode: RupeeSymbolMode;
  feedLines: number;
}

/** Printed until the store sets its own in Store Details */
export const DEFAULT_RETURN_POLICY = 'Goods once sold cannot be returned';

export const DEFAULT_PRINTER_CONFIG: PrinterConfig = {
  paperWidth: '58mm',
  columnWidth: 32,
  interfaceType: 'bluetooth',
  targetIdentifier: '00:11:22:33:AA:BB',
  autoCut: true,
  rupeeSymbolMode: 'fallback_rs',
  feedLines: 3,
};

/**
 * Text Layout Helpers strictly bound to target column pitch (32 or 48)
 */
export function padCenter(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width);
  const leftPad = Math.floor((width - text.length) / 2);
  const rightPad = width - text.length - leftPad;
  return ' '.repeat(leftPad) + text + ' '.repeat(rightPad);
}

/** Breaks long text, such as an address, between words so nothing is cut off */
export function wrapText(text: string, width: number): string[] {
  const lines: string[] = [];
  for (let word of text.split(/\s+/).filter(Boolean)) {
    const last = lines.length - 1;
    if (last >= 0 && lines[last].length + 1 + word.length <= width) {
      lines[last] += ` ${word}`;
      continue;
    }
    for (; word.length > width; word = word.slice(width)) lines.push(word.slice(0, width));
    lines.push(word);
  }
  return lines;
}

export function padBetween(left: string, right: string, width: number): string {
  const total = left.length + right.length;
  if (total >= width) {
    // Truncate left string if overflowing width
    const availableLeft = Math.max(1, width - right.length - 1);
    return left.slice(0, availableLeft) + ' ' + right;
  }
  return left + ' '.repeat(width - total) + right;
}

/** Two details on one line, or on separate lines when the paper is too narrow for both */
function detailLines(left: string, right: string, width: number): string[] {
  if (left.length + right.length < width) return [padBetween(left, right, width)];
  return [...wrapText(left, width), ...wrapText(right, width)];
}

export function formatCurrency(amount: number, rupeeMode: RupeeSymbolMode): string {
  const sym = rupeeMode === 'fallback_rs' ? 'Rs.' : '₹';
  return `${sym}${amount.toFixed(2)}`;
}

/**
 * Formats a single or multi-line invoice item dynamically conforming to column width
 * 32 cols (58mm):
 * Line 1: Item Name (truncated to 32)
 * Line 2: `  ${qty} x ${rate}           ${total}` (32 cols, total right-aligned)
 *
 * 48 cols (80mm):
 * Tabular: `Item Name (16) HSN (6) Qty (4) Rate (8) Total (10)`
 */
export function formatReceiptItem(
  name: string,
  qty: number,
  unitPrice: number,
  total: number,
  config: PrinterConfig,
  hsn?: string,
): string {
  const width = config.columnWidth;
  const currSym = config.rupeeSymbolMode === 'fallback_rs' ? 'Rs.' : '₹';
  const totalStr = `${currSym}${total.toFixed(2)}`;

  if (width === 32) {
    // 58mm compact 2-line layout
    const cleanName = name.length > 32 ? name.slice(0, 30) + '..' : name;
    const line2Left = `  ${qty} x ${currSym}${unitPrice.toFixed(2)}`;
    const line2 = padBetween(line2Left, totalStr, 32);
    return `${cleanName}\n${line2}`;
  }

  // 48 cols (80mm) wide tabular layout
  // Name(16) HSN(6) Qty(4) Rate(8) Total(10) + 4 spaces = 48. Long numbers take space from the name.
  const numbers = [
    (hsn || '0000').slice(0, 6).padEnd(6, ' '),
    String(qty).padStart(4, ' '),
    unitPrice.toFixed(2).padStart(8, ' '),
    total.toFixed(2).padStart(10, ' '),
  ].join(' ');
  const nameWidth = width - numbers.length - 1;
  const shortName = name.length > nameWidth ? `${name.slice(0, nameWidth - 2)}..` : name.padEnd(nameWidth, ' ');
  return `${shortName} ${numbers}`;
}

/**
 * Generates dynamic receipt string formatted strictly to active printer pitch
 */
export function generateReceiptText(invoice: Invoice, profile: BusinessProfile, config: PrinterConfig): string {
  const width = config.columnWidth;
  const sep = '-'.repeat(width);
  const dSep = '='.repeat(width);
  const currSym = config.rupeeSymbolMode === 'fallback_rs' ? 'Rs.' : '₹';

  const sellerName = invoice.sellerTradeName || profile.tradeName || profile.legalName || 'OptiStore Retailing';
  const sellerGstin = getBillGstin(invoice, profile);
  const sellerAddress = invoice.sellerAddress || profile.address || '';
  const sellerPhone = invoice.sellerPhone || profile.phone || '';

  const lines: string[] = [];

  // Header
  lines.push(...wrapText(sellerName.toUpperCase(), width).map((line) => padCenter(line, width)));
  if (sellerAddress) {
    lines.push(...wrapText(sellerAddress, width).map((line) => padCenter(line, width)));
  }
  if (sellerPhone) {
    lines.push(padCenter(`Tel: ${sellerPhone}`, width));
  }
  if (sellerGstin) {
    lines.push(padCenter(`GSTIN: ${sellerGstin}`, width));
  }
  lines.push(dSep);

  // Bill Metadata
  if (invoice.returnOf) lines.push(padCenter('CREDIT NOTE (RETURN)', width));
  if (invoice.status === 'Cancelled') lines.push(padCenter('*** CANCELLED ***', width));
  lines.push(
    ...detailLines(
      `${invoice.returnOf ? 'NOTE' : 'INV'}: #${invoice.invoiceNumber}`,
      `DATE: ${invoice.date || localDateString()}`,
      width,
    ),
  );
  lines.push(
    ...detailLines(`CUST: ${invoice.customerName || 'Walk-in'}`, `PAY: ${invoice.paymentMethod || 'CASH'}`, width),
  );
  if (invoice.returnOf) lines.push(...wrapText(`AGAINST BILL: #${invoice.returnOf}`, width));
  if (invoice.b2bDetails?.buyerGstin) {
    lines.push(`BUYER GSTIN: ${invoice.b2bDetails.buyerGstin}`);
  }
  lines.push(sep);

  // Column Headers
  if (width === 32) {
    lines.push(padBetween('ITEM & QTY x RATE', 'TOTAL', width));
  } else {
    lines.push('ITEM             HSN     QTY     RATE      TOTAL');
  }
  lines.push(sep);

  // Items
  for (const it of invoice.items) {
    lines.push(formatReceiptItem(it.name, it.quantity, it.price, it.total, config, it.hsnCode));
  }
  lines.push(sep);

  // Totals Breakdown
  lines.push(padBetween('SUBTOTAL:', `${currSym}${invoice.subtotal.toFixed(2)}`, width));
  if (invoice.tax > 0) {
    lines.push(
      padBetween(
        invoice.taxSplit?.isInterState ? 'TAX (IGST):' : 'TAX (CGST+SGST):',
        `${currSym}${invoice.tax.toFixed(2)}`,
        width,
      ),
    );
  }
  if (invoice.discount > 0) {
    lines.push(padBetween('DISCOUNT:', `-${currSym}${invoice.discount.toFixed(2)}`, width));
  }
  lines.push(dSep);
  lines.push(
    padBetween(invoice.returnOf ? 'REFUND:' : 'GRAND TOTAL:', `${currSym}${invoice.totalAmount.toFixed(2)}`, width),
  );
  lines.push(dSep);

  // Footer & Compliance Note
  if (invoice.returnOf) {
    lines.push(padCenter('Computer Generated Credit Note', width));
  } else {
    lines.push(padCenter('THANK YOU FOR YOUR VISIT!', width));
    lines.push(...wrapText(profile.returnPolicy ?? DEFAULT_RETURN_POLICY, width).map((line) => padCenter(line, width)));
    lines.push(padCenter(`Computer Generated ${isTaxInvoice(invoice, profile) ? 'Tax Invoice' : 'Bill'}`, width));
  }

  // ESC/POS feed lines
  for (let i = 0; i < Math.max(1, config.feedLines); i++) {
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Generates an idempotent test receipt strictly formatted for 32 or 48 characters
 */
export function generateTestReceipt(profile: BusinessProfile, config: PrinterConfig): string {
  const dummyInvoice: Invoice = {
    id: 'test-tx-001',
    invoiceNumber: 'TEST/26-27/0001',
    customerId: 'cust-walkin',
    customerName: 'Counter Cash Customer',
    date: new Date().toLocaleDateString('en-IN'),
    items: [
      {
        productId: 'p-1',
        name: 'Organic Wheat Flour 5kg',
        quantity: 1,
        price: 245.0,
        total: 245.0,
        sku: '1101',
        hsnCode: '1101',
        unit: 'pcs',
      },
      {
        productId: 'p-2',
        name: 'Dairy Fresh Butter 100g',
        quantity: 2,
        price: 56.0,
        total: 112.0,
        sku: '0405',
        hsnCode: '0405',
        unit: 'pcs',
      },
      {
        productId: 'p-3',
        name: 'Masala Chai Premix 250g',
        quantity: 1,
        price: 180.0,
        total: 180.0,
        sku: '0902',
        hsnCode: '0902',
        unit: 'pcs',
      },
    ],
    subtotal: 510.5,
    tax: chargesGst(profile) ? 26.5 : 0,
    discount: 0,
    totalAmount: chargesGst(profile) ? 537.0 : 510.5,
    status: 'Paid',
    paymentMethod: 'Cash',
    sellerTradeName: profile.tradeName || 'OptiStore Flagship',
    sellerGstin: profile.gstin || '',
    sellerAddress: profile.address || 'Shop 12, Commercial Complex',
    sellerPhone: profile.phone || '9876543210',
  };

  return generateReceiptText(dummyInvoice, profile, config);
}

/**
 * Hands the receipt to a printer app through the share sheet. OptiStore does not talk to printers itself.
 */
export async function executePrintOrSpool(
  receiptText: string,
  config: PrinterConfig,
): Promise<{ success: boolean; message: string }> {
  try {
    // In mobile React Native environment, check if native sharing or print driver is reachable
    const cacheDir = FileSystem.cacheDirectory;
    if (cacheDir && (await Sharing.isAvailableAsync())) {
      const filePath = `${cacheDir}counter_receipt_${Date.now()}.txt`;
      await FileSystem.writeAsStringAsync(filePath, receiptText);
      await Sharing.shareAsync(filePath, {
        mimeType: 'text/plain',
        dialogTitle: 'Choose your printer app',
      });
      return { success: true, message: 'Receipt shared.' };
    }

    Alert.alert(
      'Cannot Print Here',
      'Printing needs a printer app on your phone. You can share the receipt text instead.',
    );
    return { success: false, message: 'This phone cannot share files.' };
  } catch (err: any) {
    return { success: false, message: err?.message || 'Could not share the receipt.' };
  }
}
