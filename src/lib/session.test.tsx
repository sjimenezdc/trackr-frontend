import { act, render, screen } from '@testing-library/react';
import { createSessionStore, EXPIRY_MARGIN_MS, useSession, type SessionStore } from './session';

describe('session', () => {
  const NOW = Date.parse('2026-12-04T12:00:00Z');
  const HOUR = 60 * 60 * 1000;
  let store: SessionStore;
  let listener: ReturnType<typeof vi.fn<() => void>>;

  /** An ID token like Google's, with this payload. Only the payload matters here. */
  function token(payload: object): string {
    const part = (value: object) =>
      btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    return `${part({ alg: 'RS256' })}.${part(payload)}.c2lnbmF0dXJl`;
  }

  const valid = {
    sub: '1234',
    name: 'Sandra Jiménez',
    email: 'sandra@example.com',
    picture: 'https://lh3.googleusercontent.com/a/photo',
    exp: (NOW + HOUR) / 1000,
  };

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    store = createSessionStore();
    listener = vi.fn<() => void>();
    store.subscribe(listener);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('createSessionStore', () => {
    describe('when nobody has signed in', () => {
      it('should be signed out', () => {
        expect(store.get()).toEqual({ status: 'signedOut' });
      });
    });
  });

  describe('signIn', () => {
    describe('when the token is valid', () => {
      it('should accept it', () => {
        expect(store.signIn(token(valid))).toBe(true);
      });

      it('should be signed in, with the user and when it expires', () => {
        store.signIn(token(valid));

        expect(store.get()).toEqual({
          status: 'signedIn',
          token: token(valid),
          expiresAt: new Date(NOW + HOUR - EXPIRY_MARGIN_MS),
          user: {
            name: 'Sandra Jiménez',
            email: 'sandra@example.com',
            picture: 'https://lh3.googleusercontent.com/a/photo',
          },
        });
      });

      it('should tell the listeners', () => {
        store.signIn(token(valid));

        expect(listener).toHaveBeenCalledTimes(1);
      });

      it('should write nothing to storage', () => {
        store.signIn(token(valid));

        expect([localStorage.length, sessionStorage.length]).toEqual([0, 0]);
      });
    });

    describe('when the token expires in two minutes', () => {
      it('should count it as expiring in one', () => {
        store.signIn(token({ ...valid, exp: (NOW + 2 * 60_000) / 1000 }));

        expect(store.get()).toMatchObject({ expiresAt: new Date(NOW + 60_000) });
      });
    });

    describe('when the token expires in less than a minute', () => {
      it('should refuse it', () => {
        expect(store.signIn(token({ ...valid, exp: (NOW + 59_000) / 1000 }))).toBe(false);
      });
    });

    describe('when the token has no name, email or picture', () => {
      it('should have none', () => {
        store.signIn(token({ sub: '1', exp: valid.exp }));

        expect(store.get()).toMatchObject({
          user: { name: null, email: null, picture: null },
        });
      });
    });

    describe.each([
      ['a picture that is not https', { picture: 'http://lh3.googleusercontent.com/a' }],
      ['a picture that is not a text', { picture: 7 }],
      ['a picture that is not a URL', { picture: 'https://' }],
    ])('when the token has %s', (_label, change) => {
      it('should leave the picture out', () => {
        store.signIn(token({ ...valid, ...change }));

        expect(store.get()).toMatchObject({ status: 'signedIn', user: { picture: null } });
      });
    });

    describe.each([
      ['a name that is not a text', { name: ['x'] }, 'name'],
      ['an empty name', { name: '  ' }, 'name'],
      ['an email that is not a text', { email: 1 }, 'email'],
    ])('when the token has %s', (_label, change, field) => {
      it(`should leave the ${field} out`, () => {
        store.signIn(token({ ...valid, ...change }));

        expect(store.get()).toMatchObject({ status: 'signedIn', user: { [field]: null } });
      });
    });

    describe.each([
      ['empty', ''],
      ['not three parts', 'abc.def'],
      ['four parts', 'a.b.c.d'],
      ['a valid token with a fourth part', `${token(valid)}.more`],
      ['a payload that is not base64url', 'abc.***.def'],
      ['a payload that is not JSON', `abc.${btoa('not json')}.def`],
      ['a payload that is not an object', `abc.${btoa('[1]')}.def`],
      ['no expiry', token({ sub: '1' })],
      ['an expiry that is not a number', token({ sub: '1', exp: 'soon' })],
      ['no subject', token({ exp: valid.exp })],
      ['an empty subject', token({ sub: '', exp: valid.exp })],
      ['an expiry in the past', token({ ...valid, exp: (NOW - 1000) / 1000 })],
      ['an expiry within the margin', token({ ...valid, exp: (NOW + EXPIRY_MARGIN_MS) / 1000 })],
    ])('when the token is %s', (_label, value) => {
      it('should refuse it', () => {
        expect(store.signIn(value)).toBe(false);
      });

      it('should stay signed out, and tell nobody', () => {
        store.signIn(value);

        expect(store.get()).toEqual({ status: 'signedOut' });
        expect(listener).not.toHaveBeenCalled();
      });
    });

    describe('when someone is already signed in', () => {
      beforeEach(() => {
        store.signIn(token(valid));
      });

      describe('when the new token is refused', () => {
        it('should keep the session', () => {
          store.signIn('nonsense');

          expect(store.get()).toMatchObject({ status: 'signedIn', token: token(valid) });
        });
      });

      describe('when the new token lasts longer', () => {
        let renewed: string;

        beforeEach(() => {
          renewed = token({ ...valid, exp: (NOW + 2 * HOUR) / 1000 });
          store.signIn(renewed);
          vi.advanceTimersByTime(HOUR);
        });

        it('should not expire when the old one would have', () => {
          expect(store.get()).toMatchObject({ status: 'signedIn', token: renewed });
        });
      });
    });
  });

  describe('expiry', () => {
    beforeEach(() => {
      store.signIn(token(valid));
      listener.mockClear();
    });

    describe('when the margin before the expiry is not reached', () => {
      beforeEach(() => {
        vi.advanceTimersByTime(HOUR - EXPIRY_MARGIN_MS - 1);
      });

      it('should still be signed in', () => {
        expect(store.get().status).toBe('signedIn');
      });
    });

    describe('when the margin before the expiry is reached', () => {
      beforeEach(() => {
        vi.advanceTimersByTime(HOUR - EXPIRY_MARGIN_MS);
      });

      it('should be expired, and still know who it was', () => {
        expect(store.get()).toEqual({
          status: 'expired',
          user: {
            name: 'Sandra Jiménez',
            email: 'sandra@example.com',
            picture: 'https://lh3.googleusercontent.com/a/photo',
          },
        });
      });

      it('should tell the listeners once', () => {
        expect(listener).toHaveBeenCalledTimes(1);
      });
    });

    describe('when the timer is late, as in a tab put to sleep', () => {
      beforeEach(() => {
        vi.setSystemTime(NOW + 2 * HOUR);
      });

      it('should already be expired', () => {
        expect(store.get().status).toBe('expired');
      });

      it('should not tell the listeners while it is read', () => {
        store.get();

        expect(listener).not.toHaveBeenCalled();
      });

      describe('when the late timer fires', () => {
        beforeEach(() => {
          store.get();
        });

        it('should tell the listeners once', () => {
          vi.runOnlyPendingTimers();

          expect(listener).toHaveBeenCalledTimes(1);
        });
      });
    });
  });

  describe('signOut', () => {
    describe('when someone is signed in', () => {
      beforeEach(() => {
        store.signIn(token(valid));
        listener.mockClear();
      });

      it('should forget them', () => {
        store.signOut();

        expect(store.get()).toEqual({ status: 'signedOut' });
      });

      it('should tell the listeners', () => {
        store.signOut();

        expect(listener).toHaveBeenCalledTimes(1);
      });
    });

    describe('when the session had expired', () => {
      beforeEach(() => {
        store.signIn(token(valid));
        vi.advanceTimersByTime(HOUR);
      });

      it('should forget them', () => {
        store.signOut();

        expect(store.get()).toEqual({ status: 'signedOut' });
      });
    });

    describe('when the expiry would come later', () => {
      beforeEach(() => {
        store.signIn(token(valid));
        store.signOut();
        listener.mockClear();
      });

      it('should not tell the listeners again', () => {
        vi.advanceTimersByTime(HOUR);

        expect([store.get().status, listener.mock.calls.length]).toEqual(['signedOut', 0]);
      });
    });

    describe('when nobody is signed in', () => {
      it('should tell nobody', () => {
        store.signOut();

        expect(listener).not.toHaveBeenCalled();
      });
    });
  });

  describe('subscribe', () => {
    describe('when a listener unsubscribes', () => {
      beforeEach(() => {
        const unsubscribe = store.subscribe(listener);
        unsubscribe();
        listener.mockClear();
      });

      it('should not tell it', () => {
        store.signIn(token(valid));

        expect(listener).not.toHaveBeenCalled();
      });
    });
  });

  describe('useSession', () => {
    function Who() {
      const session = useSession(store);
      return <p>{session.status === 'signedIn' ? session.user.name : session.status}</p>;
    }

    describe('when nobody is signed in', () => {
      it('should show it', () => {
        render(<Who />);

        expect(screen.getByRole('paragraph')).toHaveTextContent('signedOut');
      });
    });

    describe('when someone signs in while it is shown', () => {
      beforeEach(() => {
        render(<Who />);
        act(() => void store.signIn(token(valid)));
      });

      it('should show them', () => {
        expect(screen.getByRole('paragraph')).toHaveTextContent('Sandra Jiménez');
      });

      describe('when the session expires', () => {
        beforeEach(() => {
          act(() => vi.advanceTimersByTime(HOUR));
        });

        it('should show it', () => {
          expect(screen.getByRole('paragraph')).toHaveTextContent('expired');
        });
      });
    });
  });
});
