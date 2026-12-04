import { getJson } from '../api/client';
import { createGoogleSignIn } from '../lib/google';
import { sessionStore } from './sessionStore';
import { createSignInFlow, type SignInFlow } from './signInFlow';

/**
 * The browser's storage, read only when used: just reading `window.localStorage` throws when
 * storage is blocked. The flow catches what its calls throw.
 */
const storage = {
  getItem: (key: string) => window.localStorage.getItem(key),
  setItem: (key: string, value: string) => window.localStorage.setItem(key, value),
  removeItem: (key: string) => window.localStorage.removeItem(key),
} as Storage;

// Google calls back with each token, so the flow must exist when it does.
// eslint-disable-next-line prefer-const
let flow: SignInFlow;

const google = createGoogleSignIn(
  window,
  import.meta.env.VITE_GOOGLE_CLIENT_ID,
  (token) => void flow.receive(token),
);

flow = createSignInFlow({
  google,
  session: sessionStore,
  // A token Trackr refuses never counts as signed in.
  verify: (token) => getJson('/v1/me', {}, { token }),
  storage,
});

/** Signing in to the app with Google. See `.context/sign-in.md`. */
export const signInFlow = flow;
