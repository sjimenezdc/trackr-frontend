import { createContext, use } from 'react';
import { createSessionStore, useSession, type Session, type SessionStore } from './session';

/** The panel where one signs in. Any button can open it, with `popoverTarget`. */
export const SIGN_IN_PANEL_ID = 'sign-in';

export interface SessionContextValue {
  store: SessionStore;
  /** False if the website has no Google client: then nobody can sign in. */
  signInOffered: boolean;
}

/** Who is signed in, for pages, which can't import the app's store. Signed out by default. */
export const SessionContext = createContext<SessionContextValue>({
  store: createSessionStore(),
  signInOffered: false,
});

export function useCurrentSession(): { session: Session; signInOffered: boolean } {
  const { store, signInOffered } = use(SessionContext);
  return { session: useSession(store), signInOffered };
}
