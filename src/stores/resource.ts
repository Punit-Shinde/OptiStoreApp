import { createStore } from 'zustand/vanilla';

export type Status = 'idle' | 'loading' | 'refreshing' | 'success' | 'empty' | 'partial' | 'error' | 'cancelled';

export interface Snapshot<T> {
  status: Status;
  data: T | null;
  error: string | null;
  lastUpdated: number | null;
}

const resets = new Set<() => void>();
let generation = 0;
export const sessionGeneration = () => generation;

/** Forgets everything read for this login or this set of data: log out, sample data, clear all */
export function resetSession() {
  generation++;
  [...resets].forEach((reset) => reset());
}
export function onSessionReset(reset: () => void) {
  resets.add(reset);
  return () => {
    resets.delete(reset);
  };
}

/** One set of data that can be read again on its own. Only the latest read can publish. */
export function resource<T>(empty?: (data: T) => boolean, partial?: (data: T) => boolean) {
  const initial: Snapshot<T> = { status: 'idle', data: null, error: null, lastUpdated: null };
  const store = createStore<Snapshot<T>>(() => initial);
  let id = 0;

  const statusOf = (data: T): Status => (partial?.(data) ? 'partial' : empty?.(data) ? 'empty' : 'success');

  /** Shows this data now. A read that is still running can no longer replace it. */
  function publish(data: T) {
    id++;
    store.setState({ data, status: statusOf(data), error: null, lastUpdated: Date.now() });
  }
  function cancel() {
    id++;
    store.setState({ status: 'cancelled', error: null });
  }
  function reset() {
    id++;
    store.setState(initial, true);
  }

  /**
   * True when this read was the one shown. The last good data stays while reading again.
   * `exclusive` does nothing while another read runs. `quiet` reads without a loading status.
   */
  async function run(work: () => Promise<T>, { exclusive = false, quiet = false } = {}) {
    const before = store.getState();
    if (exclusive && isBusy(before.status)) return false;
    const mine = ++id;
    if (!quiet) store.setState({ status: before.data === null ? 'loading' : 'refreshing', error: null });
    try {
      const data = await work();
      if (mine !== id) return false;
      store.setState({ data, status: statusOf(data), error: null, lastUpdated: Date.now() });
      return true;
    } catch (err) {
      console.warn('[Resource] Could not finish:', err);
      if (mine === id) store.setState({ status: 'error', error: err instanceof Error ? err.message : String(err) });
      return false;
    }
  }

  return { ...store, run, publish, cancel, reset };
}

export type Resource<T> = ReturnType<typeof resource<T>>;

/** Lives as long as the login, so a page opens with its last data while it reads again. Only at the top of a file. */
export function sessionResource<T>(empty?: (data: T) => boolean, partial?: (data: T) => boolean) {
  const result = resource(empty, partial);
  onSessionReset(result.reset);
  return result;
}

export const isBusy = (status: Status) => status === 'loading' || status === 'refreshing';
/** Nothing read yet: show the skeleton */
export const isFirstLoad = (status: Status) => status === 'idle' || status === 'loading';
export const isFailed = (status: Status) => status === 'error' || status === 'cancelled';
/** The newest numbers are on the screen */
export const isReady = (status: Status) => status === 'success' || status === 'empty' || status === 'partial';
