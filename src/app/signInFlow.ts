import { ApiError } from '../api/client';
import type { ButtonOptions, GoogleSignIn } from '../lib/google';
import type { SessionStore } from '../lib/session';

/**
 * Says that someone signed in from this browser before, so that on the next visit Google is asked
 * to sign them in again without a click. No token or personal data: only `1`.
 */
export const SIGNED_IN_BEFORE_KEY = 'trackr-signed-in-before';

export type SignInStatus =
  | { readonly state: 'idle' }
  | { readonly state: 'busy' }
  | { readonly state: 'error'; readonly message: string };

export interface SignInFlow {
  /** False if the website has no Google client: then sign-in is not shown at all. */
  readonly offered: boolean;
  status(): SignInStatus;
  subscribe(listener: () => void): () => void;
  /** Loads Google, to draw its button. False if it can't be loaded; the status says why. */
  open(): Promise<boolean>;
  renderButton(parent: HTMLElement, options?: ButtonOptions): void;
  /** A token from Google: Trackr checks it, and only then is the user signed in. */
  receive(token: string): Promise<void>;
  /** On start: signs in again without a click, if this browser signed in before. */
  resume(): Promise<void>;
  signOut(): void;
}

export interface SignInFlowOptions {
  google: GoogleSignIn | null;
  session: SessionStore;
  /** Rejects if Trackr doesn't accept the token. */
  verify: (token: string) => Promise<unknown>;
  storage: Storage;
}

const IDLE: SignInStatus = { state: 'idle' };
const BUSY: SignInStatus = { state: 'busy' };

export function createSignInFlow({
  google,
  session,
  verify,
  storage,
}: SignInFlowOptions): SignInFlow {
  const listeners = new Set<() => void>();
  let status: SignInStatus = IDLE;
  // Each token, and each sign-out, starts a new attempt: an older answer can't overwrite it.
  let attempt = 0;

  const set = (next: SignInStatus): void => {
    status = next;
    listeners.forEach((listener) => listener());
  };
  const fail = (message: string): void => set({ state: 'error', message });

  return {
    offered: google !== null,
    status: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    async open() {
      if (!google) return false;
      if (status.state === 'error') set(IDLE);
      try {
        await google.ready();
        return true;
      } catch {
        fail(
          "Google sign-in isn't available. Check your connection, or whether something blocks accounts.google.com.",
        );
        return false;
      }
    },

    renderButton(parent, options) {
      google?.renderButton(parent, options);
    },

    async receive(token) {
      const mine = ++attempt;
      set(BUSY);
      try {
        await verify(token);
      } catch (error) {
        if (mine !== attempt) return;
        fail(
          error instanceof ApiError && error.status === 401
            ? "Trackr didn't accept this Google account. Try another one."
            : "Couldn't reach Trackr. Try again.",
        );
        return;
      }
      if (mine !== attempt) return;
      if (!session.signIn(token)) {
        fail("Google's answer couldn't be used. Try again.");
        return;
      }
      write(storage, '1');
      set(IDLE);
    },

    async resume() {
      if (!google || read(storage) !== '1') return;
      try {
        await google.ready();
        google.prompt();
      } catch {
        // Nobody asked to sign in: the button says it when they do.
      }
    },

    signOut() {
      attempt++;
      session.signOut();
      google?.disableAutoSelect();
      write(storage, null);
      if (status !== IDLE) set(IDLE);
    },
  };
}

// Storage can throw: blocked cookies, private windows. Then the next visit starts signed out.
function read(storage: Storage): string | null {
  try {
    return storage.getItem(SIGNED_IN_BEFORE_KEY);
  } catch {
    return null;
  }
}

function write(storage: Storage, value: '1' | null): void {
  try {
    if (value === null) storage.removeItem(SIGNED_IN_BEFORE_KEY);
    else storage.setItem(SIGNED_IN_BEFORE_KEY, value);
  } catch {
    // Nothing to do.
  }
}
