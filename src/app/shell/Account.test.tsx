import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createSessionStore, type SessionStore } from '../../lib/session';
import type { SignInFlow, SignInStatus } from '../signInFlow';
import { Account } from './Account';

describe('Account', () => {
  const sandra = {
    id: 'a1',
    name: 'Sandra Jiménez',
    picture: 'https://lh3.googleusercontent.com/a/photo',
  };
  let user: ReturnType<typeof userEvent.setup>;
  let session: SessionStore;
  let status: SignInStatus;
  let notify: () => void;
  let flow: {
    -readonly [K in keyof SignInFlow]: K extends 'offered' ? boolean : ReturnType<typeof vi.fn>;
  };

  /** In a popover, which jsdom can't open: what is in it is found as hidden. */
  const panelStatus = () => screen.getByRole('status', { hidden: true });
  /** As the browser does when a button opens the panel: jsdom has no popovers. */
  const openPanel = (newState = 'open') => {
    const panel = panelStatus().closest('[popover]')!;
    const oldState = newState === 'open' ? 'closed' : 'open';
    const toggle = Object.assign(new Event('toggle'), { newState, oldState });
    return act(async () => {
      fireEvent(panel, toggle);
    });
  };
  const show = () =>
    render(
      <MemoryRouter>
        <Account flow={flow as unknown as SignInFlow} session={session} />
      </MemoryRouter>,
    );
  const setStatus = (next: SignInStatus) =>
    act(() => {
      status = next;
      notify();
    });

  beforeEach(() => {
    user = userEvent.setup();
    session = createSessionStore();
    status = { state: 'idle' };
    notify = () => {};
    flow = {
      offered: true,
      status: vi.fn(() => status),
      subscribe: vi.fn((listener: () => void) => {
        notify = listener;
        return () => {};
      }),
      open: vi.fn(async () => true),
      // As Google does: it adds its button to what it is given.
      renderButton: vi.fn((parent: HTMLElement) => parent.append(document.createElement('iframe'))),
      receive: vi.fn(),
      start: vi.fn(),
      sessionEnded: vi.fn(),
      signOut: vi.fn(async () => session.signOut()),
    };
  });

  describe('Account', () => {
    describe('when the website has no Google client', () => {
      beforeEach(() => {
        flow.offered = false;
      });

      it('should show nothing', () => {
        const { container } = show();

        expect(container).toBeEmptyDOMElement();
      });
    });

    describe('when it is not known yet whether there is a session', () => {
      beforeEach(() => {
        session = createSessionStore({ status: 'unknown' });
        show();
      });

      it('should show neither Sign in nor an account, so nothing flashes', () => {
        expect(screen.queryByRole('button')).toBeNull();
      });
    });

    describe('when nobody is signed in', () => {
      beforeEach(() => {
        show();
      });

      it('should offer to sign in, without loading Google yet', () => {
        expect(screen.getByRole('button', { name: 'Sign in' })).toBeVisible();
        expect(flow.open).not.toHaveBeenCalled();
      });

      it('should open its panel with the button', () => {
        const panel = panelStatus().closest('[popover]');

        expect(screen.getByRole('button', { name: 'Sign in' })).toHaveAttribute(
          'popovertarget',
          panel?.id,
        );
      });

      it('should say nothing yet', () => {
        expect(panelStatus()).toBeEmptyDOMElement();
      });
    });

    describe('when the panel opens', () => {
      beforeEach(async () => {
        show();
        await openPanel();
      });

      it('should load Google and draw its button in the panel', () => {
        expect(flow.open).toHaveBeenCalledTimes(1);
        expect(flow.renderButton).toHaveBeenCalledWith(
          expect.any(HTMLDivElement),
          expect.objectContaining({ theme: expect.stringMatching(/^(outline|filled_black)$/) }),
        );
      });

      it('should explain what signing in gives', () => {
        expect(
          screen.getByText('Sign in to see what you are watching and your list.'),
        ).toBeInTheDocument();
      });
    });

    describe('when the panel closes', () => {
      beforeEach(async () => {
        show();
        await openPanel('closed');
      });

      it('should not load Google', () => {
        expect(flow.open).not.toHaveBeenCalled();
      });
    });

    describe('when the panel is opened twice', () => {
      beforeEach(async () => {
        show();
        await openPanel();
        await openPanel();
      });

      it("should have Google's button once", () => {
        expect(document.querySelectorAll('iframe')).toHaveLength(1);
      });
    });

    describe('when Google is unavailable', () => {
      beforeEach(async () => {
        flow.open.mockImplementation(async () => {
          status = { state: 'error', message: "Google sign-in isn't available." };
          notify();
          return false;
        });
        show();
        await openPanel();
      });

      it('should say so, and draw nothing', () => {
        expect(panelStatus()).toHaveTextContent("Google sign-in isn't available.");
        expect(flow.renderButton).not.toHaveBeenCalled();
      });
    });

    describe('when Trackr is checking the token', () => {
      beforeEach(() => {
        show();
        setStatus({ state: 'busy' });
      });

      it('should say so', () => {
        expect(panelStatus()).toHaveTextContent('Signing in…');
      });
    });

    describe('when signing in failed', () => {
      beforeEach(() => {
        show();
        setStatus({ state: 'error', message: "Trackr didn't accept this Google account." });
      });

      it('should say why', () => {
        expect(panelStatus()).toHaveTextContent("Trackr didn't accept this Google account.");
      });
    });

    describe('when someone signs in', () => {
      beforeEach(() => {
        show();
        act(() => {
          session.signIn(sandra);
        });
      });

      it('should no longer offer to sign in', () => {
        expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
      });

      it('should show their picture, without saying where the page comes from', () => {
        const picture = screen
          .getByRole('button', { name: 'Account of Sandra Jiménez' })
          .querySelector('img');

        expect(picture).toHaveAttribute('src', 'https://lh3.googleusercontent.com/a/photo');
        expect(picture).toHaveAttribute('referrerpolicy', 'no-referrer');
      });

      it('should have their name in the menu', () => {
        expect(screen.getByText('Sandra Jiménez')).toBeInTheDocument();
      });
    });

    describe('when their picture fails to load', () => {
      beforeEach(() => {
        show();
        act(() => {
          session.signIn({ id: 'a1', name: 'ana', picture: 'https://lh3.googleusercontent.com/x' });
        });
        act(() => {
          screen
            .getByRole('button', { name: 'Account of ana' })
            .querySelector('img')!
            .dispatchEvent(new Event('error'));
        });
      });

      it('should show their initial', () => {
        expect(screen.getByRole('button', { name: 'Account of ana' })).toHaveTextContent('A');
      });
    });

    describe('when Trackr has no name for them', () => {
      beforeEach(() => {
        show();
        act(() => {
          session.signIn({ id: 'a1', name: null, picture: null });
        });
      });

      it('should still have an account button', () => {
        expect(screen.getByRole('button', { name: 'Your account' })).toBeVisible();
      });
    });

    describe('when Sign out is pressed', () => {
      beforeEach(async () => {
        show();
        act(() => {
          session.signIn(sandra);
        });
        await user.click(screen.getByRole('button', { name: 'Sign out', hidden: true }));
      });

      it('should sign out, and offer to sign in again', () => {
        expect(flow.signOut).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('button', { name: 'Sign in' })).toBeVisible();
      });
    });

    describe('when signing out is waiting for Trackr', () => {
      beforeEach(() => {
        show();
        act(() => {
          session.signIn(sandra);
        });
        setStatus({ state: 'busy' });
      });

      it('should say so, and not sign out twice', () => {
        expect(panelStatus()).toHaveTextContent('Signing out…');
        expect(screen.getByRole('button', { name: 'Sign out', hidden: true })).toBeDisabled();
      });
    });

    describe('when signing out failed', () => {
      beforeEach(() => {
        show();
        act(() => {
          session.signIn(sandra);
        });
        setStatus({ state: 'error', message: "Couldn't sign out. Try again." });
      });

      it('should say why, and let them try again', () => {
        expect(panelStatus()).toHaveTextContent("Couldn't sign out. Try again.");
        expect(screen.getByRole('button', { name: 'Sign out', hidden: true })).toBeEnabled();
      });
    });
  });
});
