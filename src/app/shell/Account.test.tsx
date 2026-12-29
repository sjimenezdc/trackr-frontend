import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { ApiError } from '../../api/client';
import { createSessionStore, type SessionStore } from '../../lib/session';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { en, type Words } from '../../lib/words/index';
import type { SignInFlow, SignInStatus } from '../signInFlow';
import { Account, type LanguageChoice } from './Account';

describe('Account', () => {
  const sandra = {
    id: 'a1',
    name: 'Sandra Jiménez',
    picture: 'https://lh3.googleusercontent.com/a/photo',
    language: 'en-US',
  };
  let user: ReturnType<typeof userEvent.setup>;
  let session: SessionStore;
  let status: SignInStatus;
  let notify: () => void;
  let language: { languages: string[]; change: ReturnType<typeof vi.fn<LanguageChoice['change']>> };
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
  const show = (words: Words = en) =>
    render(
      <WordsContext value={words}>
        <MemoryRouter>
          <Account flow={flow as unknown as SignInFlow} session={session} language={language} />
        </MemoryRouter>
      </WordsContext>,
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
    language = { languages: ['en-US'], change: vi.fn(async () => {}) };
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
      googleFailed: vi.fn(),
      start: vi.fn(),
      sessionEnded: vi.fn(),
      signOut: vi.fn(async () => session.signOut()),
    };
  });

  describe('Account', () => {
    describe('when the website is in Spanish and nobody is signed in', () => {
      beforeEach(() => {
        show(es);
      });

      it('should offer to sign in, in Spanish', () => {
        expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible();
        expect(screen.getByText(/^Inicia sesión para ver/)).toBeInTheDocument();
      });
    });

    describe('when the website is in Spanish and the panel opens', () => {
      beforeEach(async () => {
        show(es);
        await openPanel();
      });

      it("should ask for Google's button in Spanish", () => {
        expect(flow.renderButton).toHaveBeenCalledWith(
          expect.any(HTMLDivElement),
          expect.objectContaining({ locale: 'es' }),
        );
      });
    });

    describe('when the website is in Spanish and signing in failed', () => {
      beforeEach(() => {
        show(es);
        setStatus({ state: 'error', reason: 'refused' });
      });

      it('should say why, in Spanish', () => {
        expect(panelStatus()).toHaveTextContent('Trackr no aceptó esta cuenta de Google.');
      });
    });

    describe('when the website is in Spanish and someone is signed in', () => {
      beforeEach(() => {
        language.languages = ['en-US', 'es-ES'];
        show(es);
        act(() => {
          session.signIn({ ...sandra, language: 'es-ES' });
        });
      });

      it('should show the menu in Spanish', () => {
        expect(screen.getByRole('button', { name: 'Cuenta de Sandra Jiménez' })).toBeVisible();
        expect(
          screen.getByRole('link', { name: 'Mis servicios', hidden: true }),
        ).toBeInTheDocument();
        expect(screen.getByRole('group', { name: 'Idioma', hidden: true })).toBeInTheDocument();
        expect(
          screen.getByRole('button', { name: 'Cerrar sesión', hidden: true }),
        ).toBeInTheDocument();
      });
    });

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
          expect.objectContaining({
            theme: expect.stringMatching(/^(outline|filled_black)$/),
            locale: 'en',
            label: 'Sign in with Google',
          }),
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
          status = { state: 'error', reason: 'googleUnavailable' };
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
        setStatus({ state: 'error', reason: 'refused' });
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

    describe('when the catalogue has one language', () => {
      beforeEach(() => {
        show();
        act(() => {
          session.signIn(sandra);
        });
      });

      it('should offer no choice of language', () => {
        expect(screen.queryByRole('group', { name: 'Language', hidden: true })).toBeNull();
      });
    });

    describe('when the catalogue has two languages, and the account is in the second', () => {
      beforeEach(() => {
        language.languages = ['en-US', 'es-ES'];
        show();
        act(() => {
          session.signIn({ ...sandra, language: 'es-ES' });
        });
      });

      it('should offer each, named in itself and marked with it, the account’s chosen', () => {
        const choices = screen.getAllByRole('radio', { hidden: true });

        expect(
          choices.map((choice) => [
            choice.closest('label')?.textContent,
            choice.closest('label')?.lang,
            (choice as HTMLInputElement).checked,
          ]),
        ).toEqual([
          ['English', 'en-US', false],
          ['Español', 'es-ES', true],
        ]);
      });
    });

    describe('when another language is chosen', () => {
      beforeEach(async () => {
        language.languages = ['en-US', 'es-ES'];
        show();
        act(() => {
          session.signIn(sandra);
        });
        await user.click(screen.getByRole('radio', { name: 'Español', hidden: true }));
      });

      it('should change to it', () => {
        expect(language.change).toHaveBeenCalledWith('es-ES');
      });
    });

    describe('when changing the language is waiting for Trackr', () => {
      beforeEach(async () => {
        language.languages = ['en-US', 'es-ES'];
        language.change.mockReturnValue(new Promise(() => {}));
        show();
        act(() => {
          session.signIn(sandra);
        });
        await user.click(screen.getByRole('radio', { name: 'Español', hidden: true }));
      });

      it('should say so, and not change it twice', () => {
        expect(screen.getByRole('group', { name: 'Language', hidden: true })).toBeDisabled();
        expect(screen.getByText('Changing the language…')).toBeInTheDocument();
      });
    });

    describe('when changing the language failed', () => {
      beforeEach(async () => {
        language.languages = ['en-US', 'es-ES'];
        language.change.mockRejectedValue(new ApiError(500));
        show();
        act(() => {
          session.signIn(sandra);
        });
        await user.click(screen.getByRole('radio', { name: 'Español', hidden: true }));
      });

      it('should say so, keep the language, and let them try again', () => {
        expect(
          screen.getByText('The language couldn’t be changed. Try again.'),
        ).toBeInTheDocument();
        expect(screen.getByRole('radio', { name: 'English', hidden: true })).toBeChecked();
        expect(screen.getByRole('group', { name: 'Language', hidden: true })).toBeEnabled();
      });
    });

    describe('when the website is in Spanish and Trackr can not be reached to change the language', () => {
      beforeEach(async () => {
        language.languages = ['en-US', 'es-ES'];
        language.change.mockRejectedValue(new ApiError(null));
        show(es);
        act(() => {
          session.signIn(sandra);
        });
        await user.click(screen.getByRole('radio', { name: 'Español', hidden: true }));
      });

      it('should say so in Spanish', () => {
        expect(screen.getByText(/^No se puede conectar con Trackr/)).toBeInTheDocument();
      });
    });

    describe('when their picture fails to load', () => {
      beforeEach(() => {
        show();
        act(() => {
          session.signIn({
            id: 'a1',
            name: 'ana',
            picture: 'https://lh3.googleusercontent.com/x',
            language: 'en-US',
          });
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
          session.signIn({ id: 'a1', name: null, picture: null, language: 'en-US' });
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
        setStatus({ state: 'error', reason: 'signOut' });
      });

      it('should say why, and let them try again', () => {
        expect(panelStatus()).toHaveTextContent("Couldn't sign out. Try again.");
        expect(screen.getByRole('button', { name: 'Sign out', hidden: true })).toBeEnabled();
      });
    });
  });
});
