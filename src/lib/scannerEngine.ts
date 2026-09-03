import DocumentScanner, { ResponseType } from 'react-native-document-scanner-plugin';
import TextRecognition, { type TextLine } from '@react-native-ml-kit/text-recognition';
import { compressAndStoreMedia, getAbsoluteMediaPath } from './mediaEngine';

export interface ParsedBillItem {
  description: string;
  qty: number;
  rate: number;      // In Paise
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
  | { mode: 'AUTO_PARSED'; data: ExtractedBillData }
  | { mode: 'PINNED_FALLBACK'; relativeImagePath: string };

/**
 * Regex definitions according to Phase 5 specification
 */
const GSTIN_REGEX = /\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b/;
const DATE_REGEX = /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/;
const TOTAL_REGEX = /(?:Total|Net\s*Amount|Grand\s*Total|Total\s*Amt|Net\s*Payable)[\s:]*([₹Rs.]*\s*[\d,]+\.?\d*)/i;
const INVOICE_NO_REGEX = /(?:Inv(?:oice)?(?:\s*No\.?|\s*#)?)[\s:]*([A-Z0-9\/-]+)/i;

/**
 * Parses numeric price string into integer paise
 */
function parseRupeeStringToPaise(rawStr?: string): number {
  if (!rawStr) return 0;
  const cleaned = rawStr.replace(/[₹Rs,\s]/gi, '');
  const val = parseFloat(cleaned);
  if (isNaN(val)) return 0;
  return Math.round(val * 100);
}

/**
 * Coordinates native document capture, WebP sandboxing, on-device OCR,
 * spatial line clustering, and confidence-gated extraction.
 */
export async function scanAndParseDocument(): Promise<ScanResult | null> {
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

  if (!scannedUri) {
    return null;
  }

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

  const totalMatch = fullOcrText.match(TOTAL_REGEX);
  const detectedTotal = totalMatch ? parseRupeeStringToPaise(totalMatch[1]) : 0;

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

    // Look for numbers representing quantity and price
    // E.g. "Activa Seat Cover 2 250.00 500.00" or "Spark Plug 10 x 85 = 850"
    const numberMatches = rowText.match(/(\d+\.?\d*)/g);
    if (numberMatches && numberMatches.length >= 2) {
      const lastTwo = numberMatches.slice(-2).map((n) => parseFloat(n));
      const lineTotalPaise = Math.round(lastTwo[1] * 100);
      let qty = 1;
      let ratePaise = lineTotalPaise;

      if (numberMatches.length >= 3) {
        const potentialQty = parseInt(numberMatches[numberMatches.length - 3]);
        if (potentialQty > 0 && potentialQty <= 5000) {
          qty = potentialQty;
          ratePaise = Math.round((lastTwo[0] || (lineTotalPaise / qty / 100)) * 100);
        }
      }

      // Description is text leading up to the numeric portion
      const firstNumIndex = rowText.search(/\d/);
      const desc = firstNumIndex > 0 ? rowText.slice(0, firstNumIndex).trim() : rowText;

      if (desc.length >= 3 && lineTotalPaise > 0) {
        parsedItems.push({
          description: desc.replace(/[:\-_]/g, '').trim(),
          qty: qty || 1,
          rate: ratePaise,
          lineTotal: lineTotalPaise,
        });
      }
    }
  }

  // 6. Confidence Evaluation Gate
  // If parsed items count is 0 AND detected total is 0 (classic handwritten "kaccha" slip):
  if (parsedItems.length === 0 && detectedTotal === 0) {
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
      detectedTotal: detectedTotal || parsedItems.reduce((s, i) => s + i.lineTotal, 0),
      items: parsedItems,
      relativeImagePath,
    },
  };
}
