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
  /** What GET /v1/me/feed answers: status and body. Nothing new, unless a test says. */
  let feedReply: { status: number; body: unknown };
  /** What Your lists' request gets. */
  let listsReply: { status: number; body: unknown };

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
  const reply = (status: number, body: unknown, language?: string) =>
    new Response(JSON.stringify(body), {
      status,
      headers: {
        'content-type': status < 300 ? 'application/json' : 'application/problem+json',
        ...(language && { 'content-language': language }),
      },
    });
  /** What every request but the feed's and the lists' gets. */
  const answer = (status: number, body: unknown, language?: string) =>
    fetch.mockImplementation(async (url) =>
      String(url).startsWith('/v1/me/feed')
        ? reply(feedReply.status, feedReply.body)
        : String(url).startsWith('/v1/me/lists')
          ? reply(listsReply.status, listsReply.body)
          : reply(status, body, language),
    );
  /** The calls to Continue's endpoint. */
  const continueCalls = () => fetch.mock.calls.filter(([url]) => url === '/v1/me/continue');
  /** A feed item of one episode. */
  const feedItem = (id: string, name: string, airDate: string) => ({
    title: series(id, name).title,
    airDate,
    season: 2,
    firstEpisode: 6,
    lastEpisode: 6,
    episodeCount: 1,
    seasonPremiere: false,
    seriesPremiere: false,
  });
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
    feedReply = { status: 200, body: { aired: [], upcoming: [] } };
    listsReply = { status: 200, body: { items: [], nextCursor: null } };
    user = userEvent.setup();
    session = createSessionStore();
    router = createMemoryRouter([
      { path: '/', element: <HomePage /> },
      { path: '/search', element: <p>Results</p> },
      { path: '/feed', element: <p>Feed page</p> },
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
        await waitFor(() => expect(continueCalls()).toHaveLength(2));

        expect(continueSection().queryByRole('article')).toBeNull();
      });
    });
  });

  describe('Feed', () => {
    const feedSection = () => within(screen.getByRole('region', { name: 'Feed' }));

    describe('when nobody is signed in', () => {
      beforeEach(() => {
        open();
      });

      it('should not be there', () => {
        expect(screen.queryByRole('region', { name: 'Feed' })).toBeNull();
      });
    });

    describe('when it is not known yet whether someone is signed in', () => {
      beforeEach(() => {
        session = createSessionStore({ status: 'unknown' });
        open();
      });

      it('should not be there yet', () => {
        expect(screen.queryByRole('region', { name: 'Feed' })).toBeNull();
      });
    });

    describe('when the feed is loading', () => {
      beforeEach(() => {
        fetch.mockImplementation(async (url) =>
          String(url).startsWith('/v1/me/feed') ? new Promise(() => {}) : reply(200, { items: [] }),
        );
        session.signIn(person());
        open();
      });

      it('should hold its place', () => {
        expect(feedSection().getByTestId('feed-skeleton')).toBeInTheDocument();
      });
    });

    describe('when there is nothing new', () => {
      beforeEach(() => {
        answer(200, { items: [] });
        session.signIn(person());
        open();
      });

      it('should say so, with nothing to see all of', async () => {
        expect(await feedSection().findByText(/^Nothing new\./)).toBeVisible();
        expect(feedSection().queryByRole('link', { name: /See all/ })).toBeNull();
      });
    });

    describe('when the feed fails', () => {
      beforeEach(() => {
        feedReply = { status: 500, body: { title: 'Internal Server Error', status: 500 } };
        answer(200, { items: [] });
        session.signIn(person());
        open();
      });

      it('should say so, with a way to try again', async () => {
        expect(await feedSection().findByRole('alert')).toHaveTextContent(
          'The feed couldn’t be loaded.',
        );
        expect(feedSection().getByRole('button', { name: 'Try again' })).toBeVisible();
      });
    });

    describe('when the feed fails and then works', () => {
      beforeEach(async () => {
        feedReply = { status: 500, body: { title: 'Internal Server Error', status: 500 } };
        answer(200, { items: [] });
        session.signIn(person());
        open();
        await feedSection().findByRole('alert');
        feedReply = {
          status: 200,
          body: { aired: [feedItem('a', 'Severance', '2026-12-04')], upcoming: [] },
        };
        await user.click(feedSection().getByRole('button', { name: 'Try again' }));
      });

      it('should show it', async () => {
        expect(await feedSection().findByRole('heading', { name: 'Severance' })).toBeVisible();
      });
    });

    describe('when a country is chosen in this browser', () => {
      beforeEach(async () => {
        localStorage.setItem('trackr-country', 'ES');
        answer(200, { items: [] });
        session.signIn(person());
        open();
        await feedSection().findByText(/Nothing new/);
      });

      afterEach(() => {
        localStorage.clear();
      });

      it('should ask the feed where things stream there', () => {
        expect(fetch.mock.calls.map(([url]) => url)).toContain('/v1/me/feed?country=ES');
      });
    });

    describe('when a new episode is marked while Continue has cards', () => {
      beforeEach(async () => {
        feedReply = {
          status: 200,
          body: { aired: [feedItem('a', 'Aired 1', '2026-12-04')], upcoming: [] },
        };
        answer(200, { items: [series('bb', 'Breaking Bad')] });
        session.signIn(person());
        open();
        await screen.findByRole('article');
        // Continue's second answer never comes.
        fetch.mockImplementation(async (url) =>
          String(url).startsWith('/v1/me/feed')
            ? reply(feedReply.status, feedReply.body)
            : url === '/v1/me/continue'
              ? new Promise(() => {})
              : new Response(null, { status: 204 }),
        );
        await user.click(
          feedSection().getByRole('button', { name: 'Mark Aired 1 S2 · E6 as watched' }),
        );
        await feedSection().findByRole('button', { name: 'Undo' });
      });

      it('should keep showing its cards while it loads again', () => {
        expect(continueCalls()).toHaveLength(2);
        expect(screen.getByRole('article')).toHaveTextContent('Breaking Bad');
        expect(screen.queryByTestId('continue-skeleton')).toBeNull();
      });
    });

    describe('when there are more items than Home shows', () => {
      beforeEach(async () => {
        feedReply = {
          status: 200,
          body: {
            aired: [
              feedItem('a', 'Aired 1', '2026-12-04'),
              feedItem('b', 'Aired 2', '2026-12-03'),
              feedItem('c', 'Aired 3', '2026-12-02'),
            ],
            upcoming: [
              feedItem('d', 'Coming 1', '2026-12-06'),
              feedItem('e', 'Coming 2', '2026-12-07'),
            ],
          },
        };
        answer(200, { items: [] });
        session.signIn(person());
        open();
        await feedSection().findAllByRole('listitem');
      });

      it('should show the first four, new ones first', () => {
        expect(
          feedSection()
            .getAllByRole('heading', { level: 3 })
            .map((heading) => heading.textContent),
        ).toEqual(['Aired 1', 'Aired 2', 'Aired 3', 'Coming 1']);
      });

      it('should say when, from today', () => {
        expect(feedSection().getAllByRole('listitem')[0]).toHaveTextContent('Yesterday');
      });

      describe('when See all is clicked', () => {
        beforeEach(async () => {
          await user.click(
            feedSection().getByRole('link', { name: 'See all that is out and coming' }),
          );
        });

        it('should open the Feed page', () => {
          expect(router.state.location.pathname).toBe('/feed');
        });
      });

      it('should offer ✓ on new episodes only', () => {
        expect(
          feedSection()
            .getAllByRole('button', { name: /as watched/ })
            .map((button) => button.getAttribute('aria-label')),
        ).toEqual([
          'Mark Aired 1 S2 · E6 as watched',
          'Mark Aired 2 S2 · E6 as watched',
          'Mark Aired 3 S2 · E6 as watched',
        ]);
      });

      describe('when a new episode is marked as watched', () => {
        beforeEach(async () => {
          await user.click(
            feedSection().getByRole('button', { name: 'Mark Aired 1 S2 · E6 as watched' }),
          );
          await feedSection().findByText('Aired 1 S2 · E6 marked as watched');
        });

        it('should mark it', () => {
          expect(fetch).toHaveBeenCalledWith(
            '/v1/me/progress/a',
            expect.objectContaining({
              method: 'PUT',
              body: JSON.stringify({ episodes: [{ season: 2, episode: 6 }] }),
            }),
          );
        });

        it('should ask Continue again, as what is next changed', () => {
          expect(continueCalls()).toHaveLength(2);
        });

        describe('when it is undone', () => {
          beforeEach(async () => {
            await user.click(feedSection().getByRole('button', { name: 'Undo' }));
            await feedSection().findByRole('button', { name: 'Mark Aired 1 S2 · E6 as watched' });
          });

          it('should ask Continue again', () => {
            expect(continueCalls()).toHaveLength(3);
          });
        });

        it('should show the next item in its place', () => {
          expect(
            feedSection()
              .getAllByRole('heading', { level: 3 })
              .map((heading) => heading.textContent),
          ).toEqual(['Aired 2', 'Aired 3', 'Coming 1', 'Coming 2']);
        });
      });
    });
  });

  describe('Your lists', () => {
    const listsSection = () => within(screen.getByRole('region', { name: 'Your lists' }));

    describe('when nobody is signed in', () => {
      beforeEach(() => {
        open();
      });

      it('should have no row', () => {
        expect(screen.queryByRole('region', { name: 'Your lists' })).toBeNull();
      });
    });

    describe('when someone with a list is signed in', () => {
      beforeEach(async () => {
        listsReply = {
          status: 200,
          body: {
            items: [
              {
                id: 'l1',
                name: 'Best of 2025',
                description: null,
                ranked: true,
                visibility: 'private',
                shareToken: null,
                itemCount: 3,
                covers: [],
                coverTitleId: null,
                createdAt: '2026-12-01T10:00:00.000Z',
                updatedAt: '2026-12-01T10:00:00.000Z',
              },
            ],
            nextCursor: null,
          },
        };
        answer(200, { items: [] });
        session.signIn(person());
        open();
        await listsSection().findByRole('link', { name: /^Best of 2025/ });
      });

      it('should ask for the last ten changed', () => {
        expect(fetch).toHaveBeenCalledWith('/v1/me/lists?limit=10', expect.anything());
      });

      it('should come after Continue, before Feed', () => {
        const titles = screen.getAllByRole('heading', { level: 2 });

        expect(titles.map((title) => title.textContent)).toEqual([
          'Continue',
          'Your lists',
          'Feed',
        ]);
      });
    });

    describe('when the lists fail', () => {
      beforeEach(async () => {
        listsReply = { status: 500, body: { title: 'Error', status: 500 } };
        answer(200, { items: [] });
        session.signIn(person());
        open();
        await listsSection().findByRole('button', { name: 'Try again' });
      });

      it('should say so in its row', () => {
        expect(listsSection().getByText('Your lists couldn’t be loaded.')).toBeVisible();
      });
    });
  });

  describe('order', () => {
    beforeEach(() => {
      open();
    });

    describe('when Home is open', () => {
      it('should have Continue, and no Feed while signed out', () => {
        const titles = screen.getAllByRole('heading', { level: 2 });

        expect(titles.map((title) => title.textContent)).toEqual(['Continue']);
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

      it('should show Continue in Spanish', () => {
        expect(
          screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent),
        ).toEqual(['Continuar']);
        expect(region('Continuar').getByText(/^Inicia sesión para ver las series/)).toBeVisible();
        expect(region('Continuar').getByRole('button', { name: 'Iniciar sesión' })).toBeVisible();
        expect(screen.getByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Buscar títulos…' })).toBeVisible();
      });
    });

    describe('when the website is in Spanish and the feed has news', () => {
      beforeEach(async () => {
        feedReply = {
          status: 200,
          body: { aired: [feedItem('a', 'Separación', '2026-12-04')], upcoming: [] },
        };
        answer(200, { items: [] });
        session.signIn(person());
        openInSpanish();
        await region('Novedades').findByRole('listitem');
      });

      it('should show it in Spanish', () => {
        expect(region('Novedades').getByRole('listitem')).toHaveTextContent('T2 · E6');
        expect(region('Novedades').getByRole('listitem')).toHaveTextContent('Ayer');
        expect(
          region('Novedades').getByRole('link', { name: 'Ver todo lo disponible y lo próximo' }),
        ).toHaveTextContent('Ver todo');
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
