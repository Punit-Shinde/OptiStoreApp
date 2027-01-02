import { type ScanResult, scanAndParseDocument } from '../../../lib/scannerEngine';
import { typed, useFields } from '../../../stores/useFields';

/** Scanning a supplier bill and reviewing what was read */
export function useBillScan() {
  const [{ scanResult, reviewModalVisible }, { scanResult: setScanResult, reviewModalVisible: setReviewModalVisible }] =
    useFields(() => ({
      // Scanner Review Staging Modal State
      scanResult: typed<ScanResult | null>(null),
      reviewModalVisible: false,
    }));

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
