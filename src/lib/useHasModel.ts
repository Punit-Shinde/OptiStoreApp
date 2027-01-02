import { useEffect } from 'react';
import { getDownload, installedModels, watchDownload } from './localAI';
import { typed, useFields } from '../stores/useFields';

type Installed = Awaited<ReturnType<typeof installedModels>>;

/** The AI models on this phone, or null while that is being checked. Updates after a download, delete or choice. */
export function useLocalModels(): Installed | null {
  const [{ found }, { found: setFound }] = useFields(() => ({
    found: typed<Installed | null>(null),
  }));
  useEffect(() => {
    let isCurrent = true;
    const check = () => {
      if (getDownload()) return;
      installedModels()
        .catch(() => ({ installed: [], active: undefined }))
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

export function useHasModel(): boolean | null {
  const models = useLocalModels();
  return models && models.installed.length > 0;
}
