import { useEffect } from 'react';
import { getDownload, hasModel, watchDownload } from './localAI';
import { typed, useFields } from '../stores/useFields';

/** Whether an AI model is on this phone, or null while that is being checked. Updates after a download or delete. */
export function useHasModel(): boolean | null {
  const [{ found }, { found: setFound }] = useFields(() => ({
    found: typed<boolean | null>(null),
  }));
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
  }, [setFound]);
  return found;
}
