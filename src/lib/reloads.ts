import { useSyncExternalStore } from 'react';

/** Counts the times what is on screen must be loaded again, e.g. in another language. */
export interface Reloads {
  get(): number;
  reload(): void;
  subscribe(listener: () => void): () => void;
}

export function createReloads(): Reloads {
  const listeners = new Set<() => void>();
  let count = 0;
  return {
    get: () => count,
    reload() {
      count += 1;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** A number that changes each time what is on screen must be loaded again: use it as a key. */
export function useReloads(reloads: Reloads): number {
  return useSyncExternalStore(reloads.subscribe, reloads.get);
}
