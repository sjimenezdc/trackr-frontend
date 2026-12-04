import { ApiError } from '../api/client';
import type { GoogleSignIn } from '../lib/google';
import { GoogleUnavailableError } from '../lib/google';
import { createSessionStore, type SessionStore } from '../lib/session';
import { createSignInFlow, SIGNED_IN_BEFORE_KEY, type SignInFlow } from './signInFlow';

describe('signInFlow', () => {
  const NOW = Date.parse('2026-12-05T12:00:00Z');
  let google: { [K in keyof GoogleSignIn]: ReturnType<typeof vi.fn> };
  let session: SessionStore;
  let verify: ReturnType<typeof vi.fn<(token: string) => Promise<void>>>;
  let flow: SignInFlow;
  let listener: ReturnType<typeof vi.fn<() => void>>;

  /** An ID token like Google's. */
  function token(payload: object = {}): string {
    const part = (value: object) =>
      btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return `${part({ alg: 'RS256' })}.${part({ sub: '1', name: 'Ana', exp: NOW / 1000 + 3600, ...payload })}.sig`;
  }

  function create(withGoogle = true): SignInFlow {
    return createSignInFlow({
      google: withGoogle ? (google as unknown as GoogleSignIn) : null,
      session,
      verify,
      storage: localStorage,
    });
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    localStorage.clear();
    google = {
      ready: vi.fn(async () => {}),
      renderButton: vi.fn(),
      prompt: vi.fn(),
      disableAutoSelect: vi.fn(),
    };
    session = createSessionStore();
    verify = vi.fn<(token: string) => Promise<void>>(async () => {});
    flow = create();
    listener = vi.fn<() => void>();
    flow.subscribe(listener);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('createSignInFlow', () => {
    describe('when there is no Google client', () => {
      it('should not offer sign-in', () => {
        expect(create(false).offered).toBe(false);
      });
    });

    describe('when there is one', () => {
      it('should offer it, and be idle', () => {
        expect([flow.offered, flow.status()]).toEqual([true, { state: 'idle' }]);
      });
    });
  });

  describe('open', () => {
    describe('when Google is available', () => {
      it('should load it and say so', async () => {
        expect(await flow.open()).toBe(true);
        expect(google.ready).toHaveBeenCalledTimes(1);
      });
    });

    describe('when Google is unavailable', () => {
      beforeEach(() => {
        google.ready.mockRejectedValue(new GoogleUnavailableError('blocked'));
      });

      it('should say it is not', async () => {
        expect(await flow.open()).toBe(false);
      });

      it('should explain', async () => {
        await flow.open();

        expect(flow.status()).toEqual({
          state: 'error',
          message:
            "Google sign-in isn't available. Check your connection, or whether something blocks accounts.google.com.",
        });
      });
    });

    describe('when an earlier attempt failed', () => {
      beforeEach(async () => {
        google.ready.mockRejectedValueOnce(new GoogleUnavailableError('blocked'));
        await flow.open();
      });

      it('should start again, without the old message', async () => {
        await flow.open();

        expect(flow.status()).toEqual({ state: 'idle' });
      });
    });

    describe('when there is no Google client', () => {
      beforeEach(() => {
        flow = create(false);
      });

      it('should say it is not available, and load nothing', async () => {
        expect(await flow.open()).toBe(false);
        expect(google.ready).not.toHaveBeenCalled();
      });
    });
  });

  describe('renderButton', () => {
    describe('when it is asked to draw', () => {
      it("should draw Google's button", () => {
        const parent = document.createElement('div');

        flow.renderButton(parent, { theme: 'outline' });

        expect(google.renderButton).toHaveBeenCalledWith(parent, { theme: 'outline' });
      });
    });
  });

  describe('receive', () => {
    describe('when Trackr accepts the token', () => {
      it('should check it with Trackr, then sign in', async () => {
        await flow.receive(token());

        expect(verify).toHaveBeenCalledWith(token());
        expect(session.get()).toMatchObject({ status: 'signedIn', user: { name: 'Ana' } });
      });

      it('should be idle again', async () => {
        await flow.receive(token());

        expect(flow.status()).toEqual({ state: 'idle' });
      });

      it('should remember that this browser signed in, without the token', async () => {
        await flow.receive(token());

        expect([localStorage.getItem(SIGNED_IN_BEFORE_KEY), localStorage.length]).toEqual(['1', 1]);
      });
    });

    describe('when Trackr is still checking', () => {
      beforeEach(() => {
        verify.mockReturnValue(new Promise(() => {}));
        void flow.receive(token());
      });

      it('should be busy, and not signed in yet', () => {
        expect([flow.status(), session.get().status]).toEqual([{ state: 'busy' }, 'signedOut']);
      });
    });

    describe.each([
      [
        'Trackr refuses the token',
        new ApiError(401),
        "Trackr didn't accept this Google account. Try another one.",
      ],
      ['Trackr fails', new ApiError(500), "Couldn't reach Trackr. Try again."],
      ['there is no connection', new ApiError(null), "Couldn't reach Trackr. Try again."],
      ['something else fails', new Error('bug'), "Couldn't reach Trackr. Try again."],
    ])('when %s', (_label, error, message) => {
      beforeEach(() => {
        verify.mockRejectedValue(error);
      });

      it('should stay signed out, and explain', async () => {
        await flow.receive(token());

        expect([session.get().status, flow.status()]).toEqual([
          'signedOut',
          { state: 'error', message },
        ]);
      });

      it('should not remember a sign-in', async () => {
        await flow.receive(token());

        expect(localStorage.getItem(SIGNED_IN_BEFORE_KEY)).toBeNull();
      });
    });

    describe('when Trackr accepts a token the session can not use', () => {
      it('should stay signed out, and explain', async () => {
        await flow.receive('not-a-token');

        expect([session.get().status, flow.status()]).toEqual([
          'signedOut',
          { state: 'error', message: "Google's answer couldn't be used. Try again." },
        ]);
      });
    });

    describe('when a newer token arrives before Trackr answers the first', () => {
      let first: (value: void) => void;
      let firstDone: Promise<void>;

      beforeEach(async () => {
        verify.mockImplementationOnce(() => new Promise((resolve) => (first = resolve)));
        firstDone = flow.receive(token({ name: 'Old' }));
        await flow.receive(token({ name: 'New' }));
        first();
        await firstDone;
      });

      it('should keep the newer one', () => {
        expect(session.get()).toMatchObject({ user: { name: 'New' } });
      });
    });

    describe('when an older token fails after a newer one signed in', () => {
      let reject: (error: Error) => void;
      let olderDone: Promise<void>;

      beforeEach(async () => {
        verify.mockImplementationOnce(() => new Promise((_, fail) => (reject = fail)));
        olderDone = flow.receive(token({ name: 'Old' }));
        await flow.receive(token({ name: 'New' }));
        reject(new ApiError(401));
        await olderDone;
      });

      it('should stay signed in, without an error', () => {
        expect([session.get().status, flow.status()]).toEqual(['signedIn', { state: 'idle' }]);
      });
    });

    describe('when the status changes', () => {
      let seen: string[];

      beforeEach(() => {
        seen = [];
        flow.subscribe(() => seen.push(flow.status().state));
      });

      it('should tell the listeners: busy, then idle', async () => {
        await flow.receive(token());

        expect(seen).toEqual(['busy', 'idle']);
      });
    });

    describe('when storage is blocked', () => {
      beforeEach(() => {
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
          throw new DOMException('Blocked', 'SecurityError');
        });
      });

      it('should still sign in', async () => {
        await flow.receive(token());

        expect(session.get().status).toBe('signedIn');
      });
    });
  });

  describe('resume', () => {
    describe('when this browser signed in before', () => {
      beforeEach(() => {
        localStorage.setItem(SIGNED_IN_BEFORE_KEY, '1');
      });

      it('should ask Google, which can sign in again without a click', async () => {
        await flow.resume();

        expect(google.prompt).toHaveBeenCalledTimes(1);
      });
    });

    describe('when it never did', () => {
      it('should not load Google, so nobody is asked', async () => {
        await flow.resume();

        expect([google.ready.mock.calls.length, google.prompt.mock.calls.length]).toEqual([0, 0]);
      });
    });

    describe('when Google is unavailable', () => {
      beforeEach(() => {
        localStorage.setItem(SIGNED_IN_BEFORE_KEY, '1');
        google.ready.mockRejectedValue(new GoogleUnavailableError('blocked'));
      });

      it('should say nothing: nobody asked for it', async () => {
        await flow.resume();

        expect(flow.status()).toEqual({ state: 'idle' });
      });
    });

    describe('when storage is blocked', () => {
      beforeEach(() => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
          throw new DOMException('Blocked', 'SecurityError');
        });
      });

      it('should not ask Google', async () => {
        await flow.resume();

        expect(google.prompt).not.toHaveBeenCalled();
      });
    });

    describe('when there is no Google client', () => {
      beforeEach(() => {
        localStorage.setItem(SIGNED_IN_BEFORE_KEY, '1');
        flow = create(false);
      });

      it('should do nothing', async () => {
        await flow.resume();

        expect(google.ready).not.toHaveBeenCalled();
      });
    });
  });

  describe('signOut', () => {
    describe('when someone is signed in', () => {
      beforeEach(async () => {
        await flow.receive(token());
      });

      it('should end the session', () => {
        flow.signOut();

        expect(session.get().status).toBe('signedOut');
      });

      it('should stop Google from signing in again without asking', () => {
        flow.signOut();

        expect(google.disableAutoSelect).toHaveBeenCalledTimes(1);
      });

      it('should forget that this browser signed in', () => {
        flow.signOut();

        expect(localStorage.getItem(SIGNED_IN_BEFORE_KEY)).toBeNull();
      });
    });

    describe('when an answer from Trackr arrives after it', () => {
      let resolve: (value: void) => void;
      let pending: Promise<void>;

      beforeEach(() => {
        verify.mockImplementationOnce(() => new Promise((done) => (resolve = done)));
        pending = flow.receive(token());
        flow.signOut();
        resolve();
      });

      it('should stay signed out', async () => {
        await pending;

        expect([session.get().status, flow.status()]).toEqual(['signedOut', { state: 'idle' }]);
      });
    });
  });
});
