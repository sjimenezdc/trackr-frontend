import { useSyncExternalStore } from 'react';

/** The browser keeps them under this key. Nothing is ever sent anywhere. */
export const RECENT_KEY = 'trackr-recent-searches';

const MAX_SEARCHES = 8;
/** The API's limit for a search. */
const MAX_LENGTH = 200;

export interface RecentSearches {
  /** Newest first. The same array until something changes. */
  get(): readonly string[];
  add(search: string): void;
  clear(): void;
  subscribe(listener: () => void): () => void;
}

/**
 * The last searches in this browser. Storage can be blocked, full or hold anything: then they
 * last until the page is closed, or there are none.
 */
export function createRecentSearches(win: Window): RecentSearches {
  const listeners = new Set<() => void>();
  let searches = read(win);

  const update = (next: readonly string[]): void => {
    searches = next;
    listeners.forEach((listener) => listener());
  };

  // Another tab changed them (or cleared the storage, which has no key).
  win.addEventListener('storage', (event) => {
    if (event.key === RECENT_KEY || event.key === null) update(read(win));
  });

  return {
    get: () => searches,
    add(search) {
      const text = [...search.trim()].slice(0, MAX_LENGTH).join('').trim();
      if (text === '') return;
      const others = searches.filter((other) => !isSame(other, text));
      update([text, ...others].slice(0, MAX_SEARCHES));
      save(win, searches);
    },
    clear() {
      update([]);
      save(win, searches);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function isSame(a: string, b: string): boolean {
  return a.toLocaleLowerCase() === b.toLocaleLowerCase();
}

function read(win: Window): readonly string[] {
  try {
    const value: unknown = JSON.parse(win.localStorage.getItem(RECENT_KEY) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value
      .filter((item): item is string => typeof item === 'string' && item.trim() !== '')
      .slice(0, MAX_SEARCHES);
  } catch {
    return [];
  }
}

function save(win: Window, searches: readonly string[]): void {
  try {
    if (searches.length === 0) win.localStorage.removeItem(RECENT_KEY);
    else win.localStorage.setItem(RECENT_KEY, JSON.stringify(searches));
  } catch {
    // Nothing to do: they last until the page is closed.
  }
}

export function useRecentSearches(store: RecentSearches): readonly string[] {
  return useSyncExternalStore(store.subscribe, store.get);
}
