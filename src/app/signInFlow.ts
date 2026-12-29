import { ApiError } from '../api/client';
import type { ButtonOptions, GoogleSignIn } from '../lib/google';
import type { SessionStore, SignedInUser } from '../lib/session';

export type SignInStatus =
  | { readonly state: 'idle' }
  | { readonly state: 'busy' }
  /** Why it failed: the account menu says it in the website's words. */
  | { readonly state: 'error'; readonly reason: SignInFailure };

export type SignInFailure = 'googleUnavailable' | 'refused' | 'unreachable' | 'signOut';

/** Trackr's sessions: a cookie that the browser keeps, and that scripts can't read. */
export interface SessionApi {
  /** Starts a session with Google's ID token. Rejects with ApiError 401 if Trackr refuses it. */
  start(idToken: string): Promise<SignedInUser>;
  /** Who this browser's session belongs to. Rejects with ApiError 401 if there is none. */
  current(): Promise<SignedInUser>;
  /** Ends this browser's session. */
  end(): Promise<void>;
}

export interface SignInFlow {
  /** False if the website has no Google client: then sign-in is not shown at all. */
  readonly offered: boolean;
  status(): SignInStatus;
  subscribe(listener: () => void): () => void;
  /** Loads Google, to draw its button. False if it can't be loaded; the status says why. */
  open(): Promise<boolean>;
  renderButton(parent: HTMLElement, options?: ButtonOptions): void;
  /** A token from Google: Trackr starts a session with it, and only then is the user signed in. */
  receive(token: string): Promise<void>;
  /** Google's own sign-in failed after its button was used (in the app): the status says so. */
  googleFailed(): void;
  /** On start: asks Trackr whether this browser has a session. */
  start(): Promise<void>;
  /** Ends the session with Trackr, and only then is the user signed out. */
  signOut(): Promise<void>;
  /**
   * An answer said there is no session. Trackr is asked again, as the answer may be older than a
   * new sign-in: only if it agrees is the user signed out. Several at once ask once.
   */
  sessionEnded(): Promise<void>;
}

export interface SignInFlowOptions {
  google: GoogleSignIn | null;
  session: SessionStore;
  api: SessionApi;
}

const IDLE: SignInStatus = { state: 'idle' };
const BUSY: SignInStatus = { state: 'busy' };

export function createSignInFlow({ google, session, api }: SignInFlowOptions): SignInFlow {
  const listeners = new Set<() => void>();
  let status: SignInStatus = IDLE;
  // Each start, token and sign-out is a new attempt: an older answer can't overwrite it.
  let attempt = 0;
  let checking: Promise<void> | null = null;

  const set = (next: SignInStatus): void => {
    status = next;
    listeners.forEach((listener) => listener());
  };
  const fail = (reason: SignInFailure): void => set({ state: 'error', reason });

  const start = async (): Promise<void> => {
    const mine = ++attempt;
    try {
      const user = await api.current();
      if (mine === attempt) session.signIn(user);
    } catch {
      // No session, or Trackr can't say: signed out, and "Sign in" is there to try.
      if (mine === attempt) session.signOut();
    }
  };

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
        fail('googleUnavailable');
        return false;
      }
    },

    renderButton(parent, options) {
      google?.renderButton(parent, options);
    },

    async receive(token) {
      const mine = ++attempt;
      set(BUSY);
      let user: SignedInUser;
      try {
        user = await api.start(token);
      } catch (error) {
        if (mine !== attempt) return;
        fail(error instanceof ApiError && error.status === 401 ? 'refused' : 'unreachable');
        return;
      }
      if (mine !== attempt) return;
      session.signIn(user);
      set(IDLE);
    },

    googleFailed() {
      fail('googleUnavailable');
    },

    start,

    sessionEnded() {
      if (session.get().status !== 'signedIn') return Promise.resolve();
      checking ??= start().finally(() => {
        checking = null;
      });
      return checking;
    },

    async signOut() {
      const mine = ++attempt;
      set(BUSY);
      try {
        await api.end();
      } catch {
        if (mine === attempt) fail('signOut');
        return;
      }
      if (mine !== attempt) return;
      session.signOut();
      google?.disableAutoSelect();
      set(IDLE);
    },
  };
}
