import type { PreferencesPlugin } from '@capacitor/preferences';

/** The part of Capacitor's Preferences we use (mobile-app.md D6). */
export type KeyValueStorage = Pick<PreferencesPlugin, 'get' | 'set' | 'remove'>;

/** The app's session token, kept between launches. The website has none: its session is a cookie. */
export interface TokenStore {
  /** The saved token, or null if there is none. */
  load(): Promise<string | null>;
  save(token: string): Promise<void>;
  remove(): Promise<void>;
}

const KEY = 'trackr.sessionToken';

/**
 * Keeps the token in storage only this app can read. `load` gives the storage, loaded only when the
 * token is first needed.
 */
export function createTokenStore(load: () => Promise<KeyValueStorage>): TokenStore {
  let storage: Promise<KeyValueStorage> | null = null;
  const get = () => (storage ??= load());

  return {
    async load() {
      const { value } = await (await get()).get({ key: KEY });
      return value || null;
    },
    async save(token) {
      await (await get()).set({ key: KEY, value: token });
    },
    async remove() {
      await (await get()).remove({ key: KEY });
    },
  };
}
