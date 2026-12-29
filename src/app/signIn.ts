import { Capacitor } from '@capacitor/core';
import { onUnauthorized, setBearerToken } from '../api/client';
import { endSession, getMe, startAppSession, startSession } from '../api/session';
import { createTokenStore, type KeyValueStorage } from '../lib/appToken';
import { createGoogleSignIn } from '../lib/google';
import { createNativeGoogleSignIn, type NativeGoogle } from '../lib/nativeGoogle';
import { createAppSessionApi } from './appSession';
import { sessionStore } from './sessionStore';
import { createSignInFlow, type SessionApi, type SignInFlow } from './signInFlow';

// Google calls back with each token, so the flow must exist when it does.
// eslint-disable-next-line prefer-const
let flow: SignInFlow;

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const onToken = (token: string) => void flow.receive(token);

// In the app, Google's web sign-in can't run: the phone's own accounts sign in, and the session is
// a token kept on the phone (mobile-app.md D4, D6, D7). The plugins load only there.
const inApp = Capacitor.isNativePlatform();

// A Capacitor plugin answers any method, `then` too, so a promise can't resolve to one: it would be
// taken for a promise itself ("Preferences.then() is not implemented"). Each is wrapped in a plain
// object of the methods used.
const loadGoogle = (): Promise<NativeGoogle> =>
  import('@capgo/capacitor-social-login').then(({ SocialLogin }) => ({
    initialize: (options) => SocialLogin.initialize(options),
    login: (options) => SocialLogin.login(options),
    logout: (options) => SocialLogin.logout(options),
  }));
const loadStorage = (): Promise<KeyValueStorage> =>
  import('@capacitor/preferences').then(({ Preferences }) => ({
    get: (options) => Preferences.get(options),
    set: (options) => Preferences.set(options),
    remove: (options) => Preferences.remove(options),
  }));

const google = inApp
  ? createNativeGoogleSignIn(document, clientId, loadGoogle, {
      onToken,
      onFailure: () => flow.googleFailed(),
    })
  : createGoogleSignIn(window, clientId, onToken);

const api: SessionApi = inApp
  ? createAppSessionApi({
      tokens: createTokenStore(loadStorage),
      start: startAppSession,
      current: () => getMe(),
      end: endSession,
      sendToken: setBearerToken,
    })
  : { start: startSession, current: () => getMe(), end: endSession };

flow = createSignInFlow({ google, session: sessionStore, api });

// Any 401 may mean the session has ended: the flow checks, and signs out if it has.
onUnauthorized(() => void flow.sessionEnded());

/** Signing in to the app with Google, to a session of Trackr's. See `.context/sign-in.md`. */
export const signInFlow = flow;
