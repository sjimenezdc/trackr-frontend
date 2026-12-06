import { onUnauthorized } from '../api/client';
import { endSession, getMe, startSession } from '../api/session';
import { createGoogleSignIn } from '../lib/google';
import { sessionStore } from './sessionStore';
import { createSignInFlow, type SignInFlow } from './signInFlow';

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
  api: { start: startSession, current: () => getMe(), end: endSession },
});

// Any 401 may mean the session has ended: the flow checks, and signs out if it has.
onUnauthorized(() => void flow.sessionEnded());

/** Signing in to the app with Google, to a session of Trackr's. See `.context/sign-in.md`. */
export const signInFlow = flow;
