import { useState } from 'react';
import { type ScanResult, scanAndParseDocument } from '../../../lib/scannerEngine';

/** Scanning a supplier bill and reviewing what was read */
export function useBillScan() {
  // Scanner Review Staging Modal State
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [reviewModalVisible, setReviewModalVisible] = useState(false);

  const handleTriggerScan = async () => {
    const result = await scanAndParseDocument();
    if (result) {
      setScanResult(result);
      setReviewModalVisible(true);
    }
  };

  return { scanResult, setScanResult, reviewModalVisible, setReviewModalVisible, handleTriggerScan };
}

export type BillScan = ReturnType<typeof useBillScan>;
