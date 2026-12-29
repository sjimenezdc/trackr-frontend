import {
  createGoogleSignIn,
  GOOGLE_SCRIPT,
  GoogleUnavailableError,
  type GoogleSignIn,
} from './google';

describe('google', () => {
  const CLIENT_ID = '1234-abc.apps.googleusercontent.com';
  let onToken: ReturnType<typeof vi.fn<(token: string) => void>>;
  let id: {
    initialize: ReturnType<typeof vi.fn>;
    renderButton: ReturnType<typeof vi.fn>;
    prompt: ReturnType<typeof vi.fn>;
    disableAutoSelect: ReturnType<typeof vi.fn>;
  };
  let signIn: GoogleSignIn;

  const scripts = () =>
    [...document.querySelectorAll('script')].filter((script) => script.src === GOOGLE_SCRIPT);

  /** What Google's script does when it has loaded. */
  function scriptLoads(): void {
    vi.stubGlobal('google', { accounts: { id } });
    scripts().at(-1)?.dispatchEvent(new Event('load'));
  }

  /** The callback the client was set up with, as Google calls it. */
  function googleAnswers(response: unknown): void {
    const config = id.initialize.mock.lastCall?.[0] as { callback: (value: unknown) => void };
    config.callback(response);
  }

  beforeEach(() => {
    document.head.replaceChildren();
    vi.stubGlobal('google', undefined);
    onToken = vi.fn<(token: string) => void>();
    id = {
      initialize: vi.fn(),
      renderButton: vi.fn(),
      prompt: vi.fn(),
      disableAutoSelect: vi.fn(),
    };
    signIn = createGoogleSignIn(window, CLIENT_ID, onToken)!;
  });

  describe('createGoogleSignIn', () => {
    describe.each([
      ['missing', undefined],
      ['empty', ''],
      ['not a Google client id', 'my-client'],
      ['a Google client id with something after it', `${CLIENT_ID} x`],
    ])('when the client id is %s', (_label, clientId) => {
      it('should not offer sign-in', () => {
        expect(createGoogleSignIn(window, clientId, onToken)).toBeNull();
      });
    });

    describe('when the client id is valid', () => {
      it('should load nothing yet', () => {
        createGoogleSignIn(window, CLIENT_ID, onToken);

        expect(scripts()).toEqual([]);
      });
    });
  });

  describe('ready', () => {
    describe('when the script loads', () => {
      let ready: Promise<void>;

      beforeEach(() => {
        ready = signIn.ready();
        scriptLoads();
      });

      it('should resolve', async () => {
        await expect(ready).resolves.toBeUndefined();
      });

      it("should load Google's script once, without blocking the page", () => {
        expect(scripts().map(({ async }) => async)).toEqual([true]);
      });

      it('should set up the client to sign in again without a click when it can', async () => {
        await ready;

        expect(id.initialize).toHaveBeenCalledWith({
          client_id: CLIENT_ID,
          callback: expect.any(Function),
          auto_select: true,
          cancel_on_tap_outside: true,
          use_fedcm_for_prompt: true,
        });
      });
    });

    describe('when it is asked for again', () => {
      beforeEach(async () => {
        const first = signIn.ready();
        scriptLoads();
        await first;
      });

      it('should not load or set up anything again', async () => {
        await signIn.ready();

        expect([scripts().length, id.initialize.mock.calls.length]).toEqual([1, 1]);
      });
    });

    describe('when it is asked for twice while loading', () => {
      let both: Promise<unknown>;

      beforeEach(() => {
        both = Promise.all([signIn.ready(), signIn.ready()]);
        scriptLoads();
      });

      it('should load and set up once', async () => {
        await both;

        expect([scripts().length, id.initialize.mock.calls.length]).toEqual([1, 1]);
      });
    });

    describe("when Google's script is already on the page", () => {
      beforeEach(() => {
        vi.stubGlobal('google', { accounts: { id } });
      });

      it('should not load it again', async () => {
        await signIn.ready();

        expect([scripts().length, id.initialize.mock.calls.length]).toEqual([0, 1]);
      });
    });

    describe('when the script fails to load, as when it is blocked', () => {
      let ready: Promise<void>;

      beforeEach(() => {
        ready = signIn.ready();
        scripts()[0]?.dispatchEvent(new Event('error'));
      });

      it('should reject with GoogleUnavailableError', async () => {
        await expect(ready).rejects.toBeInstanceOf(GoogleUnavailableError);
      });

      it('should take the script away', async () => {
        await ready.catch(() => {});

        expect(scripts()).toEqual([]);
      });

      describe('when it is asked for again', () => {
        let again: Promise<void>;

        beforeEach(async () => {
          await ready.catch(() => {});
          again = signIn.ready();
          scriptLoads();
        });

        it('should try again', async () => {
          await expect(again).resolves.toBeUndefined();
        });
      });
    });

    describe('when the script loads but Google is not there', () => {
      let ready: Promise<void>;

      beforeEach(() => {
        ready = signIn.ready();
        scripts()[0]?.dispatchEvent(new Event('load'));
      });

      it('should reject with GoogleUnavailableError', async () => {
        await expect(ready).rejects.toBeInstanceOf(GoogleUnavailableError);
      });
    });

    describe('when the script takes too long', () => {
      let ready: Promise<void>;

      beforeEach(() => {
        vi.useFakeTimers();
        ready = signIn.ready();
        ready.catch(() => {});
        vi.advanceTimersByTime(10_000);
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      it('should reject with GoogleUnavailableError', async () => {
        await expect(ready).rejects.toBeInstanceOf(GoogleUnavailableError);
      });
    });

    describe('when the time to load has passed after it loaded', () => {
      beforeEach(async () => {
        vi.useFakeTimers();
        const ready = signIn.ready();
        scriptLoads();
        await ready;
        vi.advanceTimersByTime(10_000);
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      it('should leave the script in place', () => {
        expect(scripts()).toHaveLength(1);
      });
    });

    describe('when the script is almost too slow', () => {
      let ready: Promise<void>;

      beforeEach(() => {
        vi.useFakeTimers();
        ready = signIn.ready();
        vi.advanceTimersByTime(9_999);
        scriptLoads();
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      it('should resolve', async () => {
        await expect(ready).resolves.toBeUndefined();
      });
    });
  });

  describe('signing in', () => {
    beforeEach(async () => {
      const ready = signIn.ready();
      scriptLoads();
      await ready;
    });

    describe('when Google gives a token', () => {
      it('should pass it on', () => {
        googleAnswers({ credential: 'abc.def.ghi', select_by: 'btn' });

        expect(onToken).toHaveBeenCalledWith('abc.def.ghi');
      });
    });

    describe.each([
      ['no token', {}],
      ['an empty token', { credential: '' }],
      ['a token that is not text', { credential: 7 }],
      ['nothing', undefined],
    ])('when Google answers with %s', (_label, response) => {
      it('should pass nothing on', () => {
        googleAnswers(response);

        expect(onToken).not.toHaveBeenCalled();
      });
    });
  });

  describe('renderButton', () => {
    let parent: HTMLElement;

    beforeEach(() => {
      parent = document.createElement('div');
    });

    describe('when the client is not ready', () => {
      it('should throw', () => {
        expect(() => signIn.renderButton(parent)).toThrow();
      });
    });

    describe('when the client is ready', () => {
      beforeEach(async () => {
        const ready = signIn.ready();
        scriptLoads();
        await ready;
      });

      it("should draw Google's button there", () => {
        signIn.renderButton(parent, { theme: 'filled_black' });

        expect(id.renderButton).toHaveBeenCalledWith(parent, {
          type: 'standard',
          shape: 'pill',
          text: 'signin_with',
          theme: 'filled_black',
        });
      });

      it("should draw it in the language it's given", () => {
        signIn.renderButton(parent, { locale: 'es' });

        expect(id.renderButton).toHaveBeenCalledWith(
          parent,
          expect.objectContaining({ locale: 'es' }),
        );
      });
    });

    describe("when it is given the app's label", () => {
      beforeEach(async () => {
        const ready = signIn.ready();
        scriptLoads();
        await ready;
      });

      it('should leave it out: Google writes its own words', () => {
        signIn.renderButton(parent, { label: 'Sign in with Google' });

        expect(id.renderButton).toHaveBeenCalledWith(parent, {
          type: 'standard',
          shape: 'pill',
          text: 'signin_with',
        });
      });
    });
  });

  describe('disableAutoSelect', () => {
    describe('when the client is ready', () => {
      beforeEach(async () => {
        const ready = signIn.ready();
        scriptLoads();
        await ready;
      });

      it('should tell Google', () => {
        signIn.disableAutoSelect();

        expect(id.disableAutoSelect).toHaveBeenCalledTimes(1);
      });
    });

    describe('when the script never loaded', () => {
      it('should do nothing, and not load it', () => {
        signIn.disableAutoSelect();

        expect(scripts()).toEqual([]);
      });
    });
  });
});
