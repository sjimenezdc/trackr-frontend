import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { createSessionStore, type SessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { HomePage } from './HomePage';

describe('HomePage', () => {
  const NOW = Date.parse('2026-12-05T12:00:00Z');
  let router: ReturnType<typeof createMemoryRouter>;
  let user: ReturnType<typeof userEvent.setup>;
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;
  let session: SessionStore;

  /** Who Trackr says is signed in. */
  const person = (id = '1') => ({ id, name: 'Ana', picture: null, language: 'en-US' });
  const series = (id: string, name: string) => ({
    kind: 'episodes',
    title: {
      id,
      mediaType: 'tv',
      name,
      originalName: null,
      year: 2008,
      status: 'finished',
      synopsis: null,
      coverUrl: null,
      genres: [],
      score: null,
      completeness: 'full',
      externalIds: {},
    },
    watchedCount: 3,
    airedCount: 62,
    next: { season: 1, episode: 4, name: 'Cancer Man', airDate: '2008-02-17' },
  });
  const answer = (status: number, body: unknown, language?: string) =>
    fetch.mockImplementation(
      async () =>
        new Response(JSON.stringify(body), {
          status,
          headers: {
            'content-type': status < 300 ? 'application/json' : 'application/problem+json',
            ...(language && { 'content-language': language }),
          },
        }),
    );
  const openInSpanish = () =>
    render(
      <WordsContext value={es}>
        <SessionContext value={{ store: session, signInOffered: true }}>
          <RouterProvider router={router} />
        </SessionContext>
      </WordsContext>,
    );
  const open = (signInOffered = true) =>
    render(
      <SessionContext value={{ store: session, signInOffered }}>
        <RouterProvider router={router} />
      </SessionContext>,
    );
  const continueSection = () => within(screen.getByRole('region', { name: 'Continue' }));

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal('fetch', fetch);
    user = userEvent.setup();
    session = createSessionStore();
    router = createMemoryRouter([
      { path: '/', element: <HomePage /> },
      { path: '/search', element: <p>Results</p> },
    ]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('search', () => {
    beforeEach(() => {
      open();
    });

    describe('when the search box is clicked', () => {
      it('should open the search page, empty', async () => {
        await user.click(screen.getByRole('link', { name: 'Search titles…' }));

        expect(router.state.location.pathname).toBe('/search');
        expect(router.state.location.search).toBe('');
      });
    });

    describe('when Home is open', () => {
      it('should have nothing to type in', () => {
        expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
      });
    });
  });

  describe('Continue', () => {
    describe('when what someone is watching is in Spanish', () => {
      beforeEach(async () => {
        answer(200, { items: [series('bb', 'Breaking Bad')] }, 'es-ES');
        session.signIn(person());
        open();
        await continueSection().findAllByRole('article');
      });

      it('should mark the names with it, for screen readers', () => {
        expect(continueSection().getByRole('link', { name: 'Breaking Bad' })).toHaveAttribute(
          'lang',
          'es-ES',
        );
      });
    });

    describe('when it is not known yet whether someone is signed in', () => {
      beforeEach(() => {
        session = createSessionStore({ status: 'unknown' });
        open();
      });

      it('should be loading: no Sign in flashes, and nothing is asked', () => {
        expect(screen.getByTestId('continue-skeleton')).toBeInTheDocument();
        expect(continueSection().queryByRole('button', { name: 'Sign in' })).toBeNull();
        expect(fetch).not.toHaveBeenCalled();
      });
    });

    describe('when nobody is signed in', () => {
      beforeEach(() => {
        open();
      });

      it('should offer to sign in, without asking the API', () => {
        expect(continueSection().getByRole('button', { name: 'Sign in' })).toBeVisible();
        expect(fetch).not.toHaveBeenCalled();
      });
    });

    describe('when the website has no Google client', () => {
      beforeEach(() => {
        open(false);
      });

      it('should not offer to sign in', () => {
        expect(continueSection().queryByRole('button', { name: 'Sign in' })).toBeNull();
      });
    });

    describe('when no session is given, as outside the app', () => {
      beforeEach(() => {
        render(<RouterProvider router={router} />);
      });

      it('should be signed out, without offering to sign in', () => {
        expect(continueSection().queryByRole('button', { name: 'Sign in' })).toBeNull();
        expect(fetch).not.toHaveBeenCalled();
      });
    });

    describe('when someone is signed in', () => {
      beforeEach(async () => {
        answer(200, { items: [series('bb', 'Breaking Bad'), series('sev', 'Severance')] });
        session.signIn(person());
        open();
        await continueSection().findAllByRole('article');
      });

      it('should ask for their series, with no token: the browser sends the cookie', () => {
        expect(fetch).toHaveBeenCalledWith('/v1/me/continue', {
          headers: { accept: 'application/json' },
          signal: expect.any(AbortSignal),
        });
      });

      it('should show them, in order', () => {
        const names = continueSection()
          .getAllByRole('heading', { level: 3 })
          .map((heading) => heading.textContent);

        expect(names).toEqual(['Breaking Bad', 'Severance']);
      });

      describe('when they sign out', () => {
        beforeEach(() => {
          act(() => session.signOut());
        });

        it('should remove the cards at once', () => {
          expect(continueSection().queryByRole('article')).toBeNull();
          expect(continueSection().getByRole('button', { name: 'Sign in' })).toBeVisible();
        });
      });
    });

    describe('when their series are loading', () => {
      beforeEach(() => {
        fetch.mockReturnValue(new Promise(() => {}));
        session.signIn(person());
        open();
      });

      it('should hold their place', () => {
        expect(continueSection().getByTestId('continue-skeleton')).toBeInTheDocument();
      });
    });

    describe('when they have nothing to continue', () => {
      beforeEach(() => {
        answer(200, { items: [] });
        session.signIn(person());
        open();
      });

      it('should say so', async () => {
        expect(await continueSection().findByText(/when they have an episode next/)).toBeVisible();
      });
    });

    describe('when the API fails', () => {
      beforeEach(() => {
        answer(500, { title: 'Internal Server Error', status: 500 });
        session.signIn(person());
        open();
      });

      it('should say so, with a way to try again', async () => {
        expect(await continueSection().findByRole('alert')).toHaveTextContent(
          'What you are watching couldn’t be loaded.',
        );
        expect(continueSection().getByRole('button', { name: 'Try again' })).toBeVisible();
      });
    });

    describe('when the API fails and then works', () => {
      beforeEach(async () => {
        answer(500, { title: 'Internal Server Error', status: 500 });
        session.signIn(person());
        open();
        await continueSection().findByRole('alert');
        answer(200, { items: [series('bb', 'Breaking Bad')] });
        await user.click(continueSection().getByRole('button', { name: 'Try again' }));
      });

      it('should show the series', async () => {
        expect(await continueSection().findByRole('article')).toBeVisible();
      });
    });

    describe('when another user signs in after the first', () => {
      beforeEach(async () => {
        answer(200, { items: [series('bb', 'Breaking Bad')] });
        session.signIn(person('1'));
        open();
        await continueSection().findByRole('article');
        answer(200, { items: [] });
        act(() => {
          session.signOut();
          session.signIn(person('2'));
        });
      });

      it("should never show the first one's series", async () => {
        await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));

        expect(continueSection().queryByRole('article')).toBeNull();
      });
    });
  });

  describe('Feed', () => {
    beforeEach(() => {
      open();
    });

    describe('when nobody is signed in', () => {
      it('should be a preview', () => {
        const feed = within(screen.getByRole('region', { name: 'Feed' }));

        expect(feed.getByText('Preview')).toBeVisible();
      });
    });
  });

  describe('order', () => {
    beforeEach(() => {
      open();
    });

    describe('when Home is open', () => {
      it('should have Continue and then Feed', () => {
        const titles = screen.getAllByRole('heading', { level: 2 });

        expect(titles.map((title) => title.textContent)).toEqual(['Continue', 'Feed']);
      });

      it('should have nothing left to come', () => {
        expect(screen.queryByText(/on (its|their) way/)).not.toBeInTheDocument();
      });
    });
  });

  describe('network', () => {
    beforeEach(() => {
      open();
    });

    describe('when Home is open, signed out', () => {
      it('should not call the API', () => {
        expect(fetch).not.toHaveBeenCalled();
      });
    });
  });

  describe('words', () => {
    const region = (name: string) => within(screen.getByRole('region', { name }));

    describe('when the website is in Spanish and nobody is signed in', () => {
      beforeEach(() => {
        openInSpanish();
      });

      it('should show Continue and the feed in Spanish', () => {
        expect(
          screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent),
        ).toEqual(['Continuar', 'Novedades']);
        expect(region('Continuar').getByText(/^Inicia sesión para ver las series/)).toBeVisible();
        expect(region('Continuar').getByRole('button', { name: 'Iniciar sesión' })).toBeVisible();
        expect(screen.getByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Buscar títulos…' })).toBeVisible();
      });
    });

    describe('when the website is in Spanish and nothing is left to continue', () => {
      beforeEach(() => {
        answer(200, { items: [] });
        session.signIn(person());
        openInSpanish();
      });

      it('should say so in Spanish', async () => {
        expect(await region('Continuar').findByText(/^Nada que continuar/)).toBeVisible();
      });
    });

    describe('when the website is in Spanish and the API fails', () => {
      beforeEach(() => {
        answer(500, { title: 'Internal Server Error', status: 500 });
        session.signIn(person());
        openInSpanish();
      });

      it('should say so in Spanish, with a way to try again', async () => {
        expect(await region('Continuar').findByRole('alert')).toHaveTextContent(
          'No se pudo cargar lo que estás viendo.',
        );
        expect(region('Continuar').getByRole('button', { name: 'Reintentar' })).toBeVisible();
      });
    });

    describe('when the website is in Spanish and the API asks to slow down', () => {
      beforeEach(() => {
        answer(429, { title: 'Too Many Requests', status: 429 });
        session.signIn(person());
        openInSpanish();
      });

      it('should say so in Spanish', async () => {
        expect(await region('Continuar').findByRole('alert')).toHaveTextContent(
          'Demasiadas solicitudes. Espera un momento y vuelve a intentarlo.',
        );
      });
    });
  });
});
