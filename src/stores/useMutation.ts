import { useCallback, useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { isBusy, resource } from './resource';

/** One save at a time. The lock is set at once, so a second quick tap does nothing. */
export function useMutation() {
  const [action] = useState(() => resource<true>());
  const busy = useStore(action, (state) => isBusy(state.status));
  useEffect(() => action.cancel, [action]);
  /** For code that runs before the next draw, where `busy` is still old */
  const isLocked = useCallback(() => isBusy(action.getState().status), [action]);

  async function submit(work: () => unknown, onError?: (error: any) => void) {
    await action.run(
      async () => {
        try {
          await work();
        } catch (err) {
          // Told even if the page was closed meanwhile, as the save did not happen
          onError?.(err);
          throw err;
        }
        return true;
      },
      { exclusive: true },
    );
  }
  return { busy, submit, isLocked };
}
