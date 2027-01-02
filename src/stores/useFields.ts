import { useState, type Dispatch, type SetStateAction } from 'react';
import { createStore, useStore } from 'zustand';

type Setters<T> = { [K in keyof T]: Dispatch<SetStateAction<T[K]>> };

/** A store with one setter for each field */
export function createFields<T extends object>(initial: T) {
  const store = createStore<T>(() => initial);
  const setters = {} as Setters<T>;
  for (const key of Object.keys(initial) as (keyof T)[]) {
    setters[key] = (next) => {
      const state = store.getState();
      const value = typeof next === 'function' ? (next as (old: T[typeof key]) => T[typeof key])(state[key]) : next;
      if (!Object.is(value, state[key])) store.setState({ [key]: value } as unknown as Partial<T>);
    };
  }
  return { store, setters };
}

/**
 * The state of one open form, sheet or page. Each one on the screen gets its own store, and it goes when it closes.
 *
 *   const [{ name }, { name: setName }] = useFields(() => ({ name: '' }));
 */
export function useFields<T extends object>(init: () => T) {
  // React only keeps the store. The fields change through Zustand.
  const [{ store, setters }] = useState(() => createFields(init()));
  return [useStore(store), setters] as const;
}

/** Gives a field a wider type than its first value */
export function typed<T>(value: T): T {
  return value;
}
