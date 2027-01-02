import { compressAndStoreMedia, getAbsoluteMediaPath } from './mediaEngine';
import { Alert } from 'react-native';

// Safe dynamic loader for native modules (prevents Expo Go crash on startup)
let DocumentScanner: any = null;
let ResponseType: any = { ImageFilePath: 'imageFilePath' };
let TextRecognition: any = null;

try {
  const dsPkg = require('react-native-document-scanner-plugin');
  DocumentScanner = dsPkg.default || dsPkg;
  if (dsPkg.ResponseType) ResponseType = dsPkg.ResponseType;
} catch {
  console.log('[ScannerEngine] DocumentScanner native module unavailable (Running in Expo Go).');
}

try {
  const trPkg = require('@react-native-ml-kit/text-recognition');
  TextRecognition = trPkg.default || trPkg;
} catch {
  console.log('[ScannerEngine] TextRecognition native module unavailable (Running in Expo Go).');
}

export interface TextLine {
  text: string;
  frame?: {
    top: number;
    left: number;
    width: number;
    height: number;
  };
}

export interface ParsedBillItem {
  description: string;
  qty: number;
  rate: number; // In Paise
  lineTotal: number; // In Paise
  matchedItemId?: string;
}

export interface ExtractedBillData {
  gstin?: string;
  invoiceDate?: string;
  invoiceNumber?: string;
  detectedTotal?: number; // In Paise
  items: ParsedBillItem[];
  relativeImagePath: string;
}

export type ScanResult =
  { mode: 'AUTO_PARSED'; data: ExtractedBillData } | { mode: 'PINNED_FALLBACK'; relativeImagePath: string };

/**
 * Regex definitions according to Phase 5 specification
 */
const GSTIN_REGEX = /\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b/;
const DATE_REGEX = /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/;
const TOTAL_REGEX = /(?:Total\s*Amt|Total|Net\s*Amount|Net\s*Payable)[\s:]*(?:₹|Rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)/;
const INVOICE_NO_REGEX = /(?:Inv(?:oice)?(?:\s*No\.?|\s*#)?)[\s:]*([A-Z0-9\/-]+)/i;

const NUMBER = '(?:\\d{1,3}(?:,\\d{2,3})*,\\d{3}|\\d+)(?:\\.\\d+)?';
/** A number standing on its own: not the 3 of "3D", nor the 18 of "18%" */
const LONE_NUMBER = new RegExp(`(?<![\\p{L}\\d.,])${NUMBER}(?![\\p{L}\\d]|[.,]\\d|\\s*%)`, 'gu');
const toNumber = (text: string) => parseFloat(text.replace(/,/g, ''));

/** The largest amount called a total, as the one before GST is also printed. Undefined when there is none. */
function readBillTotal(text: string): number | undefined {
  const totals = [...text.matchAll(new RegExp(TOTAL_REGEX, 'gi'))].map((m) => Math.round(toNumber(m[1]) * 100));
  return Math.max(0, ...totals) || undefined;
}

/** "Seat Cover 2 1,125.00 2,250.00" or "Spark Plug 10 x 85 = 850" as an item. Null when it is not one. */
function readBillRow(row: string): ParsedBillItem | null {
  const text = row
    .replace(/\brs\.?\s*(?=\d)/gi, '')
    .replace(/(\d)\s*(?:pcs|pc|nos)\b\.?/gi, '$1 ')
    .replace(/(\d)\s*[x×*]\s*(?=[\d₹])/gi, '$1 ');
  const numbers = [...text.matchAll(LONE_NUMBER)].map((m) => ({ value: toNumber(m[0]), at: m.index }));
  if (numbers.length < 2) return null;

  const [price, total] = numbers.slice(-2);
  const lineTotal = Math.round(total.value * 100);
  const count = numbers.at(-3);
  const hasQty = !!count && count.value > 0 && count.value <= 5000;
  const qty = hasQty ? count.value : 1;
  const rate = hasQty ? Math.round(price.value * 100) || Math.round(lineTotal / qty) : lineTotal;

  const description = text
    .slice(0, hasQty ? count.at : price.at)
    // The row number
    .replace(/^\s*\d{1,3}[.)]?\s+(?=\p{L})/u, '')
    .replace(/^[\s:\-_=.|₹]+|[\s:\-_=.|₹]+$/g, '');
  if (description.length < 3 || !/\p{L}/u.test(description) || lineTotal <= 0) return null;
  return { description, qty, rate, lineTotal };
}

/**
 * Coordinates native document capture, WebP sandboxing, on-device OCR,
 * spatial line clustering, and confidence-gated extraction.
 */
export async function scanAndParseDocument(): Promise<ScanResult | null> {
  // If running inside standard Expo Go where native C++ scanner is unavailable:
  if (!DocumentScanner || typeof DocumentScanner.scanDocument !== 'function') {
    return new Promise((resolve) => {
      Alert.alert(
        'Scanner Not Available',
        'Scanning needs the installed OptiStore app.\n\nDo you want to try with a sample bill?',
        [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
          {
            text: 'Use a Sample Printed Bill',
            onPress: () => {
              resolve({
                mode: 'AUTO_PARSED',
                data: {
                  gstin: '27AABCT3518Q1ZV',
                  invoiceDate: new Date().toLocaleDateString('en-GB'),
                  invoiceNumber: 'INV-' + Math.floor(1000 + Math.random() * 9000),
                  detectedTotal: 125000, // Rs. 1,250.00
                  items: [
                    { description: 'Synthetic Motor Oil 4T 1L', qty: 2, rate: 45000, lineTotal: 90000 },
                    { description: 'Spark Plug NGK Copper', qty: 2, rate: 17500, lineTotal: 35000 },
                  ],
                  relativeImagePath: 'receipts/mock_sample_voucher.webp',
                },
              });
            },
          },
          {
            text: 'Use a Sample Handwritten Slip',
            onPress: () => {
              resolve({
                mode: 'PINNED_FALLBACK',
                relativeImagePath: 'receipts/mock_kaccha_slip.webp',
              });
            },
          },
        ],
      );
    });
  }

  let scannedUri: string | null = null;

  try {
    const scanResponse = await DocumentScanner.scanDocument({
      maxNumDocuments: 1,
      croppedImageQuality: 90,
      responseType: ResponseType.ImageFilePath,
    });

    if (scanResponse.scannedImages && scanResponse.scannedImages.length > 0) {
      scannedUri = scanResponse.scannedImages[0];
    }
  } catch (err) {
    console.warn('[ScannerEngine] DocumentScanner hardware unavailable or cancelled:', err);
    return null;
  }

  return scannedUri ? parseDocumentImage(scannedUri) : null;
}

/** All the text ML Kit can find in a photo, read on the phone */
export async function readTextInPhoto(uri: string): Promise<string> {
  return (await TextRecognition.recognize(uri)).text || '';
}

/** Stores a photo of a bill and reads its details, ready for the owner to review */
export async function parseDocumentImage(scannedUri: string): Promise<ScanResult> {
  // 1. Filesystem Sandboxing: compress and store as WebP
  const relativeImagePath = await compressAndStoreMedia(scannedUri, 'RECEIPT');
  const absolutePath = getAbsoluteMediaPath(relativeImagePath);

  // 2. Local ML Kit Text Recognition
  let ocrResult: { text: string; blocks: any[] } = { text: '', blocks: [] };
  try {
    ocrResult = await TextRecognition.recognize(absolutePath);
  } catch (ocrErr) {
    console.warn('[ScannerEngine] OCR recognition error:', ocrErr);
    // Drop directly to Pinned-Voucher fallback if OCR fails
    return {
      mode: 'PINNED_FALLBACK',
      relativeImagePath,
    };
  }

  const fullOcrText = ocrResult.text || '';

  // 3. Extract Metadata via Regex
  const gstinMatch = fullOcrText.match(GSTIN_REGEX);
  const detectedGstin = gstinMatch ? gstinMatch[0] : undefined;

  const dateMatch = fullOcrText.match(DATE_REGEX);
  const detectedDate = dateMatch ? dateMatch[0] : undefined;

  const invMatch = fullOcrText.match(INVOICE_NO_REGEX);
  const detectedInvoiceNum = invMatch ? invMatch[1] : undefined;

  // 4. Spatial Grouping of Text Lines
  // Flatten all lines across blocks
  const allLines: TextLine[] = [];
  if (ocrResult.blocks) {
    ocrResult.blocks.forEach((block) => {
      if (block.lines) {
        allLines.push(...block.lines);
      }
    });
  }

  // Sort lines vertically from top to bottom
  allLines.sort((a, b) => (a.frame?.top || 0) - (b.frame?.top || 0));

  // Group lines sharing vertical proximity (within 14px delta)
  const rows: TextLine[][] = [];
  for (const line of allLines) {
    const lineTop = line.frame?.top || 0;
    const existingRow = rows.find((r) => {
      const rowTop = r[0]?.frame?.top || 0;
      return Math.abs(lineTop - rowTop) <= 14;
    });

    if (existingRow) {
      existingRow.push(line);
    } else {
      rows.push([line]);
    }
  }

  // Sort each row horizontally (left-to-right)
  rows.forEach((r) => {
    r.sort((a, b) => (a.frame?.left || 0) - (b.frame?.left || 0));
  });

  // 5. Line Item Candidate Extraction
  const parsedItems: ParsedBillItem[] = [];

  for (const row of rows) {
    const rowText = row.map((l) => l.text).join(' ');

    // Filter out obvious header/total lines
    if (
      /Total|Subtotal|Tax|GST|Invoice|Date|Amount|Qty|Rate|Description|Sr|No\./i.test(rowText) ||
      rowText.length < 4
    ) {
      continue;
    }

    const item = readBillRow(rowText);
    if (item) parsedItems.push(item);
  }

  // "Total" and its amount can be in separate blocks, so look along each row too
  const rowsText = rows.map((row) => row.map((l) => l.text).join(' ')).join('\n');
  const detectedTotal = readBillTotal(`${fullOcrText}\n${rowsText}`);

  // 6. Confidence Evaluation Gate
  // If parsed items count is 0 AND detected total is 0 (classic handwritten "kaccha" slip):
  if (parsedItems.length === 0 && !detectedTotal) {
    return {
      mode: 'PINNED_FALLBACK',
      relativeImagePath,
    };
  }

  // Otherwise, return high-confidence auto-parsed data
  return {
    mode: 'AUTO_PARSED',
    data: {
      gstin: detectedGstin,
      invoiceDate: detectedDate,
      invoiceNumber: detectedInvoiceNum,
      detectedTotal,
      items: parsedItems,
      relativeImagePath,
    },
  };
}
