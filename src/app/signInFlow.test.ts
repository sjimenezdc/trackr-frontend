import { ApiError } from '../api/client';
import type { GoogleSignIn } from '../lib/google';
import { GoogleUnavailableError } from '../lib/google';
import { createSessionStore, type SessionStore, type SignedInUser } from '../lib/session';
import { createSignInFlow, type SessionApi, type SignInFlow } from './signInFlow';

describe('signInFlow', () => {
  const ana: SignedInUser = { id: 'a1', name: 'Ana', picture: null, language: 'en-US' };
  const bea: SignedInUser = { id: 'b2', name: 'Bea', picture: null, language: 'en-US' };
  let google: { [K in keyof GoogleSignIn]: ReturnType<typeof vi.fn> };
  let session: SessionStore;
  let api: { [K in keyof SessionApi]: ReturnType<typeof vi.fn> };
  let flow: SignInFlow;

  function create(withGoogle = true): SignInFlow {
    return createSignInFlow({
      google: withGoogle ? (google as unknown as GoogleSignIn) : null,
      session,
      api: api as unknown as SessionApi,
    });
  }

  /** A call that answers when told to. */
  function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise<T>((yes, no) => {
      resolve = yes;
      reject = no;
    });
    return { promise, resolve, reject };
  }

  beforeEach(() => {
    google = {
      ready: vi.fn(async () => {}),
      renderButton: vi.fn(),
      disableAutoSelect: vi.fn(),
    };
    session = createSessionStore({ status: 'unknown' });
    api = {
      start: vi.fn(async () => ana),
      current: vi.fn(async () => ana),
      end: vi.fn(async () => {}),
    };
    flow = create();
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

      it('should say it is not, and why', async () => {
        expect(await flow.open()).toBe(false);
        expect(flow.status()).toEqual({ state: 'error', reason: 'googleUnavailable' });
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

  describe('start', () => {
    describe('when this browser has a session', () => {
      it('should ask Trackr who it is, and be signed in as them', async () => {
        await flow.start();

        expect(api.current).toHaveBeenCalledTimes(1);
        expect(session.get()).toEqual({ status: 'signedIn', user: ana });
      });

      it('should not load Google: nobody asked to sign in', async () => {
        await flow.start();

        expect(google.ready).not.toHaveBeenCalled();
      });
    });

    describe.each([
      ['there is no session', new ApiError(401)],
      ['Trackr fails', new ApiError(500)],
      ['there is no connection', new ApiError(null)],
    ])('when %s', (_label, error) => {
      beforeEach(() => {
        api.current.mockRejectedValue(error);
      });

      it('should be signed out, quietly', async () => {
        await flow.start();

        expect([session.get(), flow.status()]).toEqual([
          { status: 'signedOut' },
          { state: 'idle' },
        ]);
      });
    });

    describe('when someone signs in before Trackr answers', () => {
      let current: ReturnType<typeof deferred<SignedInUser>>;
      let started: Promise<void>;

      beforeEach(async () => {
        current = deferred<SignedInUser>();
        api.current.mockReturnValue(current.promise);
        api.start.mockResolvedValue(bea);
        started = flow.start();
        await flow.receive('google-token');
        current.reject(new ApiError(401));
        await started;
      });

      it('should keep them signed in', () => {
        expect(session.get()).toEqual({ status: 'signedIn', user: bea });
      });
    });

    describe('when someone signs in before Trackr says who the old session was', () => {
      beforeEach(async () => {
        const current = deferred<SignedInUser>();
        api.current.mockReturnValue(current.promise);
        api.start.mockResolvedValue(bea);
        const started = flow.start();
        await flow.receive('google-token');
        current.resolve(ana);
        await started;
      });

      it('should keep who signed in last', () => {
        expect(session.get()).toEqual({ status: 'signedIn', user: bea });
      });
    });
  });

  describe('googleFailed', () => {
    describe("when Google's sign-in fails in the app", () => {
      it('should say Google is unavailable, still signed out', () => {
        flow.googleFailed();

        expect([flow.status(), session.get()]).toEqual([
          { state: 'error', reason: 'googleUnavailable' },
          { status: 'unknown' },
        ]);
      });
    });
  });

  describe('receive', () => {
    describe('when Trackr accepts the token', () => {
      it('should start a session with it, and be signed in as who Trackr says', async () => {
        await flow.receive('google-token');

        expect(api.start).toHaveBeenCalledWith('google-token');
        expect([session.get(), flow.status()]).toEqual([
          { status: 'signedIn', user: ana },
          { state: 'idle' },
        ]);
      });

      it('should keep nothing in the browser: the cookie is the session', async () => {
        await flow.receive('google-token');

        expect([localStorage.length, sessionStorage.length]).toEqual([0, 0]);
      });
    });

    describe('when Trackr is still checking', () => {
      beforeEach(() => {
        api.start.mockReturnValue(new Promise(() => {}));
        void flow.receive('google-token');
      });

      it('should be busy, and not signed in yet', () => {
        expect([flow.status(), session.get().status]).toEqual([{ state: 'busy' }, 'unknown']);
      });
    });

    describe.each([
      ['Trackr refuses the token', new ApiError(401), 'refused'],
      ['Trackr fails', new ApiError(500), 'unreachable'],
      ['there is no connection', new ApiError(null), 'unreachable'],
      ['something else fails', new Error('bug'), 'unreachable'],
    ])('when %s', (_label, error, reason) => {
      beforeEach(() => {
        session.signOut();
        api.start.mockRejectedValue(error);
      });

      it('should stay signed out, and say why', async () => {
        await flow.receive('google-token');

        expect([session.get().status, flow.status()]).toEqual([
          'signedOut',
          { state: 'error', reason },
        ]);
      });
    });

    describe('when a newer token arrives before Trackr answers the first', () => {
      beforeEach(async () => {
        const first = deferred<SignedInUser>();
        api.start.mockReturnValueOnce(first.promise).mockResolvedValueOnce(bea);
        const firstDone = flow.receive('old');
        await flow.receive('new');
        first.resolve(ana);
        await firstDone;
      });

      it('should keep the newer one', () => {
        expect(session.get()).toEqual({ status: 'signedIn', user: bea });
      });
    });

    describe('when an older token fails after a newer one signed in', () => {
      beforeEach(async () => {
        const first = deferred<SignedInUser>();
        api.start.mockReturnValueOnce(first.promise).mockResolvedValueOnce(bea);
        const olderDone = flow.receive('old');
        await flow.receive('new');
        first.reject(new ApiError(401));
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
        await flow.receive('google-token');

        expect(seen).toEqual(['busy', 'idle']);
      });
    });
  });

  describe('signOut', () => {
    beforeEach(async () => {
      await flow.receive('google-token');
    });

    describe('when Trackr ends the session', () => {
      beforeEach(async () => {
        await flow.signOut();
      });

      it('should end it with Trackr, and be signed out', () => {
        expect(api.end).toHaveBeenCalledTimes(1);
        expect([session.get(), flow.status()]).toEqual([
          { status: 'signedOut' },
          { state: 'idle' },
        ]);
      });

      it('should stop Google from signing in again without asking', () => {
        expect(google.disableAutoSelect).toHaveBeenCalledTimes(1);
      });
    });

    describe('when Trackr has not answered yet', () => {
      beforeEach(() => {
        api.end.mockReturnValue(new Promise(() => {}));
        void flow.signOut();
      });

      it('should be busy, and still signed in', () => {
        expect([flow.status(), session.get().status]).toEqual([{ state: 'busy' }, 'signedIn']);
      });
    });

    describe('when Trackr cannot be reached', () => {
      beforeEach(async () => {
        api.end.mockRejectedValue(new ApiError(null));
        await flow.signOut();
      });

      it('should stay signed in, as the cookie still is, and say why', () => {
        expect([session.get().status, flow.status()]).toEqual([
          'signedIn',
          { state: 'error', reason: 'signOut' },
        ]);
      });
    });

    describe('when a sign-in answer from Trackr arrives after it', () => {
      beforeEach(async () => {
        const late = deferred<SignedInUser>();
        api.start.mockReturnValueOnce(late.promise);
        const pending = flow.receive('google-token');
        await flow.signOut();
        late.resolve(bea);
        await pending;
      });

      it('should stay signed out', () => {
        expect([session.get().status, flow.status()]).toEqual(['signedOut', { state: 'idle' }]);
      });
    });
  });

  describe('sessionEnded', () => {
    describe('when someone is signed in', () => {
      beforeEach(async () => {
        await flow.start();
        api.current.mockClear();
      });

      describe('when Trackr says the session has ended', () => {
        beforeEach(async () => {
          api.current.mockRejectedValue(new ApiError(401));
          await flow.sessionEnded();
        });

        it('should check, and be signed out', () => {
          expect(api.current).toHaveBeenCalledTimes(1);
          expect(session.get()).toEqual({ status: 'signedOut' });
        });

        it('should not end it again with Trackr', () => {
          expect(api.end).not.toHaveBeenCalled();
        });
      });

      describe('when Trackr says it still runs, as for a 401 older than a new sign-in', () => {
        let seen: string[];

        beforeEach(async () => {
          seen = [];
          session.subscribe(() => seen.push(session.get().status));
          await flow.sessionEnded();
        });

        it('should stay signed in, never signed out on the way', () => {
          expect(session.get()).toEqual({ status: 'signedIn', user: ana });
          expect(seen).not.toContain('signedOut');
        });
      });

      describe('when several answers are 401 at once', () => {
        beforeEach(async () => {
          api.current.mockRejectedValue(new ApiError(401));
          await Promise.all([flow.sessionEnded(), flow.sessionEnded(), flow.sessionEnded()]);
        });

        it('should check once', () => {
          expect(api.current).toHaveBeenCalledTimes(1);
          expect(session.get().status).toBe('signedOut');
        });
      });

      describe('when they sign in again after it was checked', () => {
        beforeEach(async () => {
          api.current.mockRejectedValue(new ApiError(401));
          await flow.sessionEnded();
          api.current.mockResolvedValue(bea);
          await flow.receive('google-token');
          await flow.sessionEnded();
        });

        it('should check again', () => {
          expect(api.current).toHaveBeenCalledTimes(2);
        });
      });
    });

    describe('when nobody is signed in', () => {
      beforeEach(async () => {
        session.signOut();
        await flow.sessionEnded();
      });

      it('should ask nothing', () => {
        expect(api.current).not.toHaveBeenCalled();
      });
    });
  });
});
