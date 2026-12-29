/** Google Identity Services, loaded only when sign-in is used. */
export const GOOGLE_SCRIPT = 'https://accounts.google.com/gsi/client';

/** Long enough for a slow phone; after it, sign-in says it is unavailable. */
const LOAD_TIMEOUT_MS = 10_000;

/** Google's script couldn't be loaded: blocked, offline, or too slow. */
export class GoogleUnavailableError extends Error {
  override readonly name = 'GoogleUnavailableError';
}

/** The options of Google's button that we let callers choose. */
export interface ButtonOptions {
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  width?: number;
  /** The language of its words, as `es`: Google's own otherwise. */
  locale?: string;
  /**
   * The words of the app's own button ("Sign in with Google"), as the website's words give them.
   * Google's button on the website writes its own, in `locale`.
   */
  label?: string;
}

/** Whether `clientId` looks like a Google OAuth client id. */
export function isGoogleClientId(clientId: string | undefined): clientId is string {
  return clientId !== undefined && /^[\w.-]+\.apps\.googleusercontent\.com$/.test(clientId);
}

export interface GoogleSignIn {
  /** Loads Google's script once and sets up the client. Rejects with GoogleUnavailableError. */
  ready(): Promise<void>;
  /** Draws Google's sign-in button in `parent`. Only after `ready`. */
  renderButton(parent: HTMLElement, options?: ButtonOptions): void;
  /** After signing out: Google must not sign the user in again without asking. */
  disableAutoSelect(): void;
}

/** The part of Google's API we use. Their script defines `google.accounts.id`. */
interface GoogleId {
  initialize(config: {
    client_id: string;
    callback: (response: unknown) => void;
    auto_select: boolean;
    cancel_on_tap_outside: boolean;
    use_fedcm_for_prompt: boolean;
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
  prompt(): void;
  disableAutoSelect(): void;
}

/**
 * Sign-in with Google, or null if `clientId` is not a Google web client id: then sign-in is not
 * offered and everything else works. `onToken` receives each ID token Google gives.
 */
export function createGoogleSignIn(
  win: Window,
  clientId: string | undefined,
  onToken: (token: string) => void,
): GoogleSignIn | null {
  if (!isGoogleClientId(clientId)) {
    return null;
  }
  let loading: Promise<GoogleId> | null = null;
  let client: GoogleId | null = null;

  const setUp = (id: GoogleId): GoogleId => {
    id.initialize({
      client_id: clientId,
      callback: (response) => {
        const credential = (response as { credential?: unknown } | undefined)?.credential;
        if (typeof credential === 'string' && credential.length > 0) {
          onToken(credential);
        }
      },
      auto_select: true,
      cancel_on_tap_outside: true,
      use_fedcm_for_prompt: true,
    });
    client = id;
    return id;
  };

  const ready = (): GoogleId => {
    if (!client) throw new Error('Google sign-in is used before it is ready');
    return client;
  };

  return {
    async ready() {
      loading ??= load(win).then(setUp, (error: unknown) => {
        loading = null;
        throw error;
      });
      await loading;
    },
    renderButton(parent, { theme, size, width, locale } = {}) {
      // Not `label`: Google's button writes its own words.
      ready().renderButton(parent, {
        type: 'standard',
        shape: 'pill',
        text: 'signin_with',
        ...(theme !== undefined && { theme }),
        ...(size !== undefined && { size }),
        ...(width !== undefined && { width }),
        ...(locale !== undefined && { locale }),
      });
    },
    disableAutoSelect() {
      client?.disableAutoSelect();
    },
  };
}

function googleId(win: Window): GoogleId | undefined {
  return (win as { google?: { accounts?: { id?: GoogleId } } }).google?.accounts?.id;
}

function load(win: Window): Promise<GoogleId> {
  const present = googleId(win);
  if (present) return Promise.resolve(present);

  return new Promise((resolve, reject) => {
    const script = win.document.createElement('script');
    const fail = (reason: string) => {
      clearTimeout(timer);
      script.remove();
      reject(new GoogleUnavailableError(`Google sign-in is unavailable: ${reason}`));
    };
    const timer = setTimeout(() => fail('it took too long to load'), LOAD_TIMEOUT_MS);
    script.addEventListener('load', () => {
      const id = googleId(win);
      if (!id) return fail('its script did not set it up');
      clearTimeout(timer);
      resolve(id);
    });
    script.addEventListener('error', () => fail('its script could not be loaded'));
    // Scripts added from code don't block the page.
    script.src = GOOGLE_SCRIPT;
    win.document.head.append(script);
  });
}
