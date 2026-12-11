import { act, render, screen } from '@testing-library/react';
import { createSessionStore, useSession, type SessionStore, type SignedInUser } from './session';

describe('session', () => {
  const ana: SignedInUser = {
    id: '00000000-0000-4000-8000-0000000000a1',
    name: 'Ana García',
    picture: 'https://lh3.googleusercontent.com/a/photo',
    language: 'en-US',
  };
  let store: SessionStore;
  let listener: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    store = createSessionStore();
    listener = vi.fn<() => void>();
    store.subscribe(listener);
  });

  describe('createSessionStore', () => {
    describe('when it is created with nothing', () => {
      it('should be signed out', () => {
        expect(store.get()).toEqual({ status: 'signedOut' });
      });
    });

    describe('when the page has just loaded', () => {
      it('should not know yet', () => {
        expect(createSessionStore({ status: 'unknown' }).get()).toEqual({ status: 'unknown' });
      });
    });
  });

  describe('signIn', () => {
    describe('when someone signs in', () => {
      beforeEach(() => {
        store.signIn(ana);
      });

      it('should be signed in, as them', () => {
        expect(store.get()).toEqual({ status: 'signedIn', user: ana });
      });

      it('should tell the listeners', () => {
        expect(listener).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('signOut', () => {
    describe('when someone is signed in', () => {
      beforeEach(() => {
        store.signIn(ana);
        listener.mockClear();
        store.signOut();
      });

      it('should be signed out, and tell the listeners', () => {
        expect(store.get()).toEqual({ status: 'signedOut' });
        expect(listener).toHaveBeenCalledTimes(1);
      });
    });

    describe('when it was not known yet', () => {
      beforeEach(() => {
        store = createSessionStore({ status: 'unknown' });
        store.subscribe(listener);
        store.signOut();
      });

      it('should be signed out, and tell the listeners', () => {
        expect(store.get()).toEqual({ status: 'signedOut' });
        expect(listener).toHaveBeenCalledTimes(1);
      });
    });

    describe('when nobody is signed in', () => {
      beforeEach(() => {
        store.signOut();
      });

      it('should tell nobody: nothing changed', () => {
        expect(listener).not.toHaveBeenCalled();
      });
    });
  });

  describe('subscribe', () => {
    describe('when a listener unsubscribes', () => {
      let other: ReturnType<typeof vi.fn<() => void>>;

      beforeEach(() => {
        other = vi.fn<() => void>();
        store.subscribe(other)();
      });

      it('should not be told any more', () => {
        store.signIn(ana);

        expect(other).not.toHaveBeenCalled();
      });
    });
  });

  describe('useSession', () => {
    function Who() {
      const session = useSession(store);
      return <p>{session.status === 'signedIn' ? session.user.name : session.status}</p>;
    }

    describe('when nobody is signed in', () => {
      beforeEach(() => {
        render(<Who />);
      });

      it('should show it', () => {
        expect(screen.getByText('signedOut')).toBeInTheDocument();
      });
    });

    describe('when someone signs in while it is shown', () => {
      beforeEach(() => {
        render(<Who />);
        act(() => store.signIn(ana));
      });

      it('should show them', () => {
        expect(screen.getByText('Ana García')).toBeInTheDocument();
      });
    });
  });
});
