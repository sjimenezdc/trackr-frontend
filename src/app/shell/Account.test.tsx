import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createSessionStore, type SessionStore } from '../../lib/session';
import type { SignInFlow, SignInStatus } from '../signInFlow';
import { Account } from './Account';

describe('Account', () => {
  const NOW = Date.parse('2026-12-05T12:00:00Z');
  let user: ReturnType<typeof userEvent.setup>;
  let session: SessionStore;
  let status: SignInStatus;
  let notify: () => void;
  let flow: {
    -readonly [K in keyof SignInFlow]: K extends 'offered' ? boolean : ReturnType<typeof vi.fn>;
  };

  function token(payload: object): string {
    const part = (value: object) =>
      btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    return `${part({})}.${part({ sub: '1', exp: NOW / 1000 + 3600, ...payload })}.sig`;
  }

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
  const show = () => render(<Account flow={flow as unknown as SignInFlow} session={session} />);
  const setStatus = (next: SignInStatus) =>
    act(() => {
      status = next;
      notify();
    });

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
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
      resume: vi.fn(),
      signOut: vi.fn(() => session.signOut()),
    };
  });

  afterEach(() => {
    vi.useRealTimers();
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
          session.signIn(
            token({
              name: 'Sandra Jiménez',
              email: 'sandra@example.com',
              picture: 'https://lh3.googleusercontent.com/a/photo',
            }),
          );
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

      it('should have their name and email in the menu', () => {
        expect([
          screen.getByText('Sandra Jiménez'),
          screen.getByText('sandra@example.com'),
        ]).toHaveLength(2);
      });

      it('should never show the token', () => {
        expect(document.body.textContent).not.toContain('.sig');
      });
    });

    describe('when their picture fails to load', () => {
      beforeEach(() => {
        show();
        act(() => {
          session.signIn(token({ name: 'ana', picture: 'https://lh3.googleusercontent.com/x' }));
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

    describe('when the token has no name', () => {
      beforeEach(() => {
        show();
        act(() => {
          session.signIn(token({ email: 'bo@example.com' }));
        });
      });

      it('should use the email', () => {
        expect(screen.getByRole('button', { name: 'Account of bo@example.com' })).toHaveTextContent(
          'B',
        );
      });
    });

    describe('when the session expires', () => {
      beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
        show();
        act(() => {
          session.signIn(token({ name: 'Ana' }));
        });
        act(() => {
          vi.advanceTimersByTime(60 * 60 * 1000);
        });
      });

      it('should offer to sign in again', () => {
        expect([
          screen.queryByRole('button', { name: 'Account of Ana' }),
          screen.getByRole('button', { name: 'Sign in' }),
        ]).toEqual([null, expect.anything()]);
      });
    });

    describe('when Sign out is pressed', () => {
      beforeEach(async () => {
        show();
        act(() => {
          session.signIn(token({ name: 'Ana' }));
        });
        await user.click(screen.getByRole('button', { name: 'Sign out', hidden: true }));
      });

      it('should sign out, and offer to sign in again', () => {
        expect(flow.signOut).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('button', { name: 'Sign in' })).toBeVisible();
      });
    });
  });
});
