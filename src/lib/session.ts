import { useSyncExternalStore } from 'react';

/**
 * A token counts as expired this long before Google says, so that a request never leaves with
 * one that dies on the way.
 */
export const EXPIRY_MARGIN_MS = 60 * 1000;

/** Who is signed in, as their ID token says. For display only: the backend checks the token. */
export interface SignedInUser {
  readonly name: string | null;
  readonly email: string | null;
  /** An https URL, or null. */
  readonly picture: string | null;
}

export type Session =
  | { readonly status: 'signedOut' }
  | {
      readonly status: 'signedIn';
      /** Google's ID token, for the Authorization header. Never log, store or show it. */
      readonly token: string;
      readonly expiresAt: Date;
      readonly user: SignedInUser;
    }
  /** The token has expired; who it was is kept, to ask them to sign in again. */
  | { readonly status: 'expired'; readonly user: SignedInUser };

export interface SessionStore {
  get(): Session;
  /** Starts a session with Google's ID token. False if it is malformed or about to expire. */
  signIn(token: string): boolean;
  signOut(): void;
  subscribe(listener: () => void): () => void;
}

const SIGNED_OUT: Session = { status: 'signedOut' };

/** Keeps the session in memory only: closing or reloading the page ends it. */
export function createSessionStore(): SessionStore {
  const listeners = new Set<() => void>();
  let session: Session = SIGNED_OUT;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const set = (next: Session): void => {
    clearTimeout(timer);
    timer = undefined;
    session = next;
    if (next.status === 'signedIn') {
      timer = setTimeout(expire, next.expiresAt.getTime() - Date.now());
    }
    listeners.forEach((listener) => listener());
  };
  const expire = (): void => {
    if (session.status === 'signedIn') {
      set({ status: 'expired', user: session.user });
    } else if (session.status === 'expired') {
      // Found expired earlier by get(), which told nobody.
      listeners.forEach((listener) => listener());
    }
  };

  return {
    get() {
      // A timer can fire late, e.g. in a tab the browser put to sleep. React may be reading this
      // while it renders, so nobody is told here: the timer still tells them when it fires.
      if (session.status === 'signedIn' && session.expiresAt.getTime() <= Date.now()) {
        session = { status: 'expired', user: session.user };
      }
      return session;
    },
    signIn(token) {
      const payload = readPayload(token);
      const expiry = payload && typeof payload.exp === 'number' ? payload.exp * 1000 : NaN;
      const expiresAt = expiry - EXPIRY_MARGIN_MS;
      if (!payload || !Number.isFinite(expiry) || !isText(payload.sub) || expiresAt <= Date.now()) {
        return false;
      }
      set({
        status: 'signedIn',
        token,
        expiresAt: new Date(expiresAt),
        user: {
          name: isText(payload.name) ? payload.name.trim() : null,
          email: isText(payload.email) ? payload.email : null,
          picture: isHttpsUrl(payload.picture) ? payload.picture : null,
        },
      });
      return true;
    },
    signOut() {
      if (session !== SIGNED_OUT) {
        set(SIGNED_OUT);
      }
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

/** The middle part of a JWT, without checking its signature. Null if it isn't one. */
function readPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  const payload = parts[1];
  if (parts.length !== 3 || !payload) {
    return null;
  }
  try {
    const binary = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const value: unknown = JSON.parse(
      new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0))),
    );
    // An array has no expiry, so it is refused like anything else without one.
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}
