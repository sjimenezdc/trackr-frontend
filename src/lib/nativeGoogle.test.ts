import type { LoginResult } from '@capgo/capacitor-social-login';
import { GoogleUnavailableError, type GoogleSignIn } from './google';
import { createNativeGoogleSignIn, type NativeGoogle } from './nativeGoogle';

describe('nativeGoogle', () => {
  const CLIENT_ID = '1234-abc.apps.googleusercontent.com';
  let plugin: { [K in keyof NativeGoogle]: ReturnType<typeof vi.fn> };
  let load: ReturnType<typeof vi.fn<() => Promise<NativeGoogle>>>;
  let onToken: ReturnType<typeof vi.fn<(token: string) => void>>;
  let onFailure: ReturnType<typeof vi.fn<() => void>>;
  let signIn: GoogleSignIn;

  const loggedIn = (idToken: string | null): LoginResult => ({
    provider: 'google',
    result: {
      responseType: 'online',
      idToken,
      accessToken: null,
      profile: {
        email: null,
        familyName: null,
        givenName: null,
        id: null,
        name: null,
        imageUrl: null,
      },
    },
  });

  const create = (clientId: string | undefined) =>
    createNativeGoogleSignIn(document, clientId, load, { onToken, onFailure });

  /** Draws the button in a new element and returns it. */
  const draw = (options = {}) => {
    const parent = document.createElement('div');
    signIn.renderButton(parent, options);
    return parent.querySelector('button')!;
  };

  /** Clicks it, and waits for the sign-in it starts. */
  const tap = async (button: HTMLButtonElement) => {
    button.click();
    await vi.waitFor(() => expect(plugin.login).toHaveBeenCalled());
    await Promise.resolve();
    await Promise.resolve();
  };

  beforeEach(() => {
    plugin = {
      initialize: vi.fn(async () => {}),
      login: vi.fn(async () => loggedIn('google-id-token')),
      logout: vi.fn(async () => {}),
    };
    load = vi.fn(async () => plugin as unknown as NativeGoogle);
    onToken = vi.fn();
    onFailure = vi.fn();
    signIn = create(CLIENT_ID)!;
  });

  describe('createNativeGoogleSignIn', () => {
    describe.each([
      ['missing', undefined],
      ['not a Google client id', 'abc'],
    ])('when the client id is %s', (_label, clientId) => {
      it('should not offer sign-in', () => {
        expect(create(clientId)).toBeNull();
      });
    });

    describe('when it is a Google client id', () => {
      it('should not load the plugin until sign-in is used', () => {
        expect(load).not.toHaveBeenCalled();
      });
    });
  });

  describe('ready', () => {
    describe('when the plugin loads', () => {
      beforeEach(async () => {
        await signIn.ready();
      });

      it('should set it up for the web client id, asking for the ID token only', () => {
        expect(plugin.initialize).toHaveBeenCalledExactlyOnceWith({
          google: { webClientId: CLIENT_ID, skipAuthOnlyAuthorizationAfterSignIn: true },
        });
      });
    });

    describe('when it is called twice', () => {
      beforeEach(async () => {
        await signIn.ready();
      });

      it('should set it up once', async () => {
        await signIn.ready();

        expect(plugin.initialize).toHaveBeenCalledTimes(1);
      });
    });

    describe('when the plugin fails to set up', () => {
      beforeEach(() => {
        plugin.initialize.mockRejectedValueOnce(new Error('no Play services'));
      });

      it('should reject with GoogleUnavailableError', async () => {
        await expect(signIn.ready()).rejects.toBeInstanceOf(GoogleUnavailableError);
      });
    });

    describe('when it failed once', () => {
      beforeEach(async () => {
        plugin.initialize.mockRejectedValueOnce(new Error('no Play services'));
        await signIn.ready().catch(() => {});
      });

      it('should try again', async () => {
        await signIn.ready();

        expect(plugin.initialize).toHaveBeenCalledTimes(2);
      });
    });
  });

  describe('renderButton', () => {
    beforeEach(async () => {
      await signIn.ready();
    });

    describe('when it is given words and a theme', () => {
      it('should draw a button with them', () => {
        const button = draw({ label: 'Iniciar sesión con Google', theme: 'filled_black' });

        expect(button).toHaveAccessibleName('Iniciar sesión con Google');
        expect([button.type, button.dataset.theme]).toEqual(['button', 'filled_black']);
      });
    });

    describe('when the button is tapped and Google gives a token', () => {
      let button: HTMLButtonElement;

      beforeEach(() => {
        button = draw({ label: 'Sign in with Google' });
      });

      it('should ask Google, and pass on its ID token', async () => {
        await tap(button);

        expect(plugin.login).toHaveBeenCalledWith({ provider: 'google', options: {} });
        expect(onToken).toHaveBeenCalledExactlyOnceWith('google-id-token');
        expect(onFailure).not.toHaveBeenCalled();
      });
    });

    describe('when the user closes Google’s sheet', () => {
      let button: HTMLButtonElement;

      beforeEach(() => {
        plugin.login.mockRejectedValueOnce(
          Object.assign(new Error('user cancelled'), { code: 'USER_CANCELLED' }),
        );
        button = draw({ label: 'Sign in with Google' });
      });

      it('should say nothing', async () => {
        await tap(button);

        expect([onToken.mock.calls, onFailure.mock.calls]).toEqual([[], []]);
      });
    });

    describe('when Google fails', () => {
      let button: HTMLButtonElement;

      beforeEach(() => {
        plugin.login.mockRejectedValueOnce(new Error('[28444] Developer console is not set up'));
        button = draw({ label: 'Sign in with Google' });
      });

      it('should report a failure', async () => {
        await tap(button);

        expect(onFailure).toHaveBeenCalledTimes(1);
        expect(onToken).not.toHaveBeenCalled();
      });
    });

    describe('when Google answers without an ID token', () => {
      let button: HTMLButtonElement;

      beforeEach(() => {
        plugin.login.mockResolvedValueOnce(loggedIn(null));
        button = draw({ label: 'Sign in with Google' });
      });

      it('should report a failure', async () => {
        await tap(button);

        expect(onFailure).toHaveBeenCalledTimes(1);
        expect(onToken).not.toHaveBeenCalled();
      });
    });
  });

  describe('disableAutoSelect', () => {
    describe('when the plugin is set up', () => {
      beforeEach(async () => {
        await signIn.ready();
      });

      it('should sign out of Google, so the next sign-in asks again', () => {
        signIn.disableAutoSelect();

        expect(plugin.logout).toHaveBeenCalledWith({ provider: 'google' });
      });
    });

    describe('when signing out of Google fails', () => {
      beforeEach(async () => {
        await signIn.ready();
        plugin.logout.mockRejectedValueOnce(new Error('offline'));
      });

      it('should not throw', () => {
        expect(() => signIn.disableAutoSelect()).not.toThrow();
      });
    });

    describe('when it was never set up', () => {
      it('should do nothing', () => {
        signIn.disableAutoSelect();

        expect(load).not.toHaveBeenCalled();
      });
    });
  });
});
