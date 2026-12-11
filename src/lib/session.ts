import { useSyncExternalStore } from 'react';

/** Who is signed in, as Trackr says. For display only: the session cookie is what counts. */
export interface SignedInUser {
  readonly id: string;
  readonly name: string | null;
  /** An https URL, or null. */
  readonly picture: string | null;
  /** The account's catalogue language, e.g. es-ES: the API answers in it. */
  readonly language: string;
}

export type Session =
  /** The page has just loaded, and Trackr hasn't said yet whether there is a session. */
  | { readonly status: 'unknown' }
  | { readonly status: 'signedOut' }
  | { readonly status: 'signedIn'; readonly user: SignedInUser };

export interface SessionStore {
  get(): Session;
  signIn(user: SignedInUser): void;
  signOut(): void;
  subscribe(listener: () => void): () => void;
}

const SIGNED_OUT: Session = { status: 'signedOut' };

/**
 * Who is signed in, for the page. The session itself is a cookie that scripts can't read: this
 * only says what Trackr answered about it.
 */
export function createSessionStore(initial: Session = SIGNED_OUT): SessionStore {
  const listeners = new Set<() => void>();
  let session = initial;

  const set = (next: Session): void => {
    session = next;
    listeners.forEach((listener) => listener());
  };

  return {
    get: () => session,
    signIn: (user) => set({ status: 'signedIn', user }),
    signOut() {
      if (session.status !== 'signedOut') set(SIGNED_OUT);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useSession(store: SessionStore): Session {
  return useSyncExternalStore(store.subscribe, store.get);
}
