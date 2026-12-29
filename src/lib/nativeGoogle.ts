import type { LoginResult, SocialLoginPlugin } from '@capgo/capacitor-social-login';
import { GoogleUnavailableError, isGoogleClientId, type GoogleSignIn } from './google';

/** The part of the sign-in plugin we use (mobile-app.md D7). */
export type NativeGoogle = Pick<SocialLoginPlugin, 'initialize' | 'login' | 'logout'>;

export interface NativeGoogleHandlers {
  /** Each ID token Google gives, for the web client id: the API checks it as the website's. */
  onToken(token: string): void;
  /** Google's sheet failed, other than by the user closing it. */
  onFailure(): void;
}

/**
 * Sign-in with Google in the app, with the accounts already on the phone (Android's Credential
 * Manager), or null if `clientId` is not a Google client id. The same `GoogleSignIn` as the
 * website's, so the sign-in flow doesn't tell them apart. `load` gives the plugin, loaded only
 * when sign-in is used.
 */
export function createNativeGoogleSignIn(
  doc: Document,
  clientId: string | undefined,
  load: () => Promise<NativeGoogle>,
  handlers: NativeGoogleHandlers,
): GoogleSignIn | null {
  if (!isGoogleClientId(clientId)) {
    return null;
  }
  let loading: Promise<NativeGoogle> | null = null;
  let plugin: NativeGoogle | null = null;

  const setUp = async (): Promise<NativeGoogle> => {
    const loaded = await load();
    await loaded.initialize({
      google: {
        webClientId: clientId,
        // Only the ID token is needed: no authorization step, which can hang on a stock activity.
        skipAuthOnlyAuthorizationAfterSignIn: true,
      },
    });
    plugin = loaded;
    return loaded;
  };

  const signIn = async (): Promise<void> => {
    if (!plugin) return;
    let result: LoginResult;
    try {
      result = await plugin.login({ provider: 'google', options: {} });
    } catch (error) {
      // Closing Google's sheet is a choice, not a failure: nothing to say.
      if (!isCancelled(error)) handlers.onFailure();
      return;
    }
    const token = idToken(result);
    if (token) handlers.onToken(token);
    else handlers.onFailure();
  };

  return {
    async ready() {
      loading ??= setUp().catch((error: unknown) => {
        loading = null;
        throw new GoogleUnavailableError('Google sign-in is unavailable in the app', {
          cause: error,
        });
      });
      await loading;
    },
    renderButton(parent, { theme, label = '' } = {}) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.textContent = label;
      // The account menu's CSS draws it, light or dark.
      button.dataset.theme = theme ?? 'outline';
      button.addEventListener('click', () => void signIn());
      parent.append(button);
    },
    disableAutoSelect() {
      // The next sign-in asks which account again. Nothing to do if it fails.
      plugin?.logout({ provider: 'google' }).catch(() => {});
    },
  };
}

function isCancelled(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'USER_CANCELLED'
  );
}

function idToken(result: LoginResult): string | null {
  if (result.provider !== 'google' || result.result.responseType !== 'online') return null;
  return result.result.idToken || null;
}
