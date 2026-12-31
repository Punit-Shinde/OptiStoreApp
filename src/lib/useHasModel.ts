import { useEffect, useState } from 'react';
import { getDownload, hasModel, watchDownload } from './localAI';

/** Whether an AI model is on this phone, or null while that is being checked. Updates after a download or delete. */
export function useHasModel(): boolean | null {
  const [found, setFound] = useState<boolean | null>(null);
  useEffect(() => {
    let isCurrent = true;
    const check = () => {
      if (getDownload()) return;
      hasModel()
        .catch(() => false)
        .then((result) => {
          if (isCurrent) setFound(result);
        });
    };
    check();
    const stopWatching = watchDownload(check);
    return () => {
      isCurrent = false;
      stopWatching();
    };
  }, []);
  return found;
}
