import { useEffect, useState } from 'react';
import { onSessionReset, resource } from './resource';

/** A resource for one open page or sheet, for data that depends on what is chosen there */
export function useOwnResource<T>(empty?: (data: T) => boolean) {
  const [own] = useState(() => resource<T>(empty));
  useEffect(() => own.cancel, [own]);
  return own;
}

/** Reads when the page opens, when `read` or any of `changes` changes, and after the store's data was replaced */
export function useRead(read: () => unknown, ...changes: unknown[]) {
  useEffect(() => {
    void read();
    return onSessionReset(() => void read());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller lists what makes the data old
  }, [read, ...changes]);
}
