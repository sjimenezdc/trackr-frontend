export interface Cache<T> {
  /** In an object, as the data itself may be empty. */
  get(key: string): { data: T } | undefined;
  set(key: string, data: T): void;
  clear(): void;
}

/** Remembers the last `max` things for `maxAgeMs`. Lasts until the page is reloaded. */
export function createCache<T>({ max, maxAgeMs }: { max: number; maxAgeMs: number }): Cache<T> {
  // A Map keeps the order in which keys were added, so the first one is the oldest.
  const entries = new Map<string, { data: T; savedAt: number }>();

  return {
    get(key) {
      const entry = entries.get(key);
      if (!entry || Date.now() - entry.savedAt >= maxAgeMs) return undefined;
      return { data: entry.data };
    },
    set(key, data) {
      entries.delete(key);
      entries.set(key, { data, savedAt: Date.now() });
      for (const oldest of entries.keys()) {
        if (entries.size <= max) break;
        entries.delete(oldest);
      }
    },
    clear() {
      entries.clear();
    },
  };
}
