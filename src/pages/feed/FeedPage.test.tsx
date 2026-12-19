import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { createSessionStore, type SessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { FeedPage } from './FeedPage';

describe('FeedPage', () => {
  // Midday, so it is the 19th wherever the tests run.
  const NOW = Date.parse('2026-12-19T12:00:00Z');
  let router: ReturnType<typeof createMemoryRouter>;
  let user: ReturnType<typeof userEvent.setup>;
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;
  let session: SessionStore;

  const person = () => ({ id: '1', name: 'Ana', picture: null, language: 'en-US' });
  const series = (id: string, name: string) => ({
    id,
    mediaType: 'tv',
    name,
    originalName: null,
    year: 2022,
    status: 'ongoing',
    synopsis: null,
    coverUrl: null,
    genres: [],
    score: null,
    completeness: 'full',
    externalIds: {},
  });
  /** An item of one series: one episode, unless said otherwise. */
  const item = (
    id: string,
    name: string,
    airDate: string,
    fields: Partial<{
      season: number;
      firstEpisode: number | null;
      lastEpisode: number | null;
      episodeCount: number;
      seasonPremiere: boolean;
      seriesPremiere: boolean;
      watchOn: { id: number; name: string; logoUrl: string | null } | null;
    }> = {},
  ) => ({
    title: series(id, name),
    airDate,
    season: 2,
    firstEpisode: 6,
    lastEpisode: 6,
    episodeCount: 1,
    seasonPremiere: false,
    seriesPremiere: false,
    watchOn: null,
    ...fields,
  });
  const film = (id: string, name: string, airDate: string) => ({
    ...item(id, name, airDate),
    title: { ...series(id, name), mediaType: 'movie' },
    season: null,
    firstEpisode: null,
    lastEpisode: null,
    episodeCount: 0,
  });
  const json = (status: number, body?: unknown) =>
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'content-type': status < 300 ? 'application/json' : 'application/problem+json' },
    });
  /**
   * The feed for GET /v1/me/feed, `watched` for GET of progress, and `writes` (status) for marking
   * and unmarking.
   */
  const serve = (
    feed: unknown,
    { watched = [], writes = 204 }: { watched?: unknown[]; writes?: number } = {},
  ) =>
    fetch.mockImplementation(async (url, init) => {
      if (String(url).startsWith('/v1/me/feed')) return json(200, feed);
      if (!init?.method || init.method === 'GET') {
        return json(200, { kind: 'episodes', watched, watchedCount: 0, airedCount: 0, next: null });
      }
      return writes < 300
        ? new Response(null, { status: writes })
        : json(writes, { status: writes });
    });
  const writes = () =>
    fetch.mock.calls
      .filter(([, init]) => init?.method === 'PUT' || init?.method === 'DELETE')
      .map(([url, init]) => [init?.method, url, JSON.parse(String(init?.body))]);
  const episodes = (season: number, ...numbers: number[]) => ({
    episodes: numbers.map((episode) => ({ season, episode })),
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
  const open = (signInOffered = true) =>
    render(
      <SessionContext value={{ store: session, signInOffered }}>
        <RouterProvider router={router} />
      </SessionContext>,
    );
  const openInSpanish = () =>
    render(
      <WordsContext value={es}>
        <SessionContext value={{ store: session, signInOffered: true }}>
          <RouterProvider router={router} />
        </SessionContext>
      </WordsContext>,
    );
  const section = (name: string) => within(screen.getByRole('region', { name }));
  /** Each row of a section as "name | facts | day", in order. The poster is only decoration. */
  const rows = (name: string) =>
    section(name)
      .getAllByRole('listitem')
      .map((row) =>
        [within(row).getByRole('link'), row.querySelector('p'), row.querySelector('time')]
          .map((element) => element?.textContent)
          .join(' | '),
      );

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal('fetch', fetch);
    user = userEvent.setup();
    session = createSessionStore();
    router = createMemoryRouter(
      [
        { path: '/feed', element: <FeedPage /> },
        { path: '/title/:id', element: <p>Title page</p> },
      ],
      { initialEntries: ['/feed'] },
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('FeedPage', () => {
    describe('when nobody is signed in', () => {
      beforeEach(() => {
        open();
      });

      it('should offer to sign in, without asking the API', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Feed' })).toBeVisible();
        expect(
          screen.getByText(
            'Sign in to see new episodes of the series you track, and films coming out.',
          ),
        ).toBeVisible();
        expect(screen.getByRole('button', { name: 'Sign in' })).toBeVisible();
        expect(fetch).not.toHaveBeenCalled();
      });
    });

    describe('when nobody is signed in and signing in is not offered', () => {
      beforeEach(() => {
        open(false);
      });

      it('should say what the feed is for, with no button', () => {
        expect(
          screen.getByText(
            'Sign in to see new episodes of the series you track, and films coming out.',
          ),
        ).toBeVisible();
        expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
      });
    });

    describe('when it is not known yet whether someone is signed in', () => {
      beforeEach(() => {
        session = createSessionStore({ status: 'unknown' });
        open();
      });

      it('should be loading, and ask nothing', () => {
        expect(screen.getByTestId('feed-skeleton')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
        expect(fetch).not.toHaveBeenCalled();
      });
    });

    describe('when the feed is on its way', () => {
      beforeEach(() => {
        fetch.mockReturnValue(new Promise(() => {}));
        session.signIn(person());
        open();
      });

      it('should be loading', () => {
        expect(screen.getByTestId('feed-skeleton')).toBeInTheDocument();
      });
    });

    describe('when the feed could not be loaded', () => {
      beforeEach(async () => {
        answer(503, { status: 503, title: 'Unavailable' });
        session.signIn(person());
        open();
        await screen.findByRole('alert');
      });

      it('should say so, and offer to try again', () => {
        expect(screen.getByRole('alert')).toHaveTextContent('The feed couldn’t be loaded.');
        expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
      });
    });

    describe('when there is nothing new', () => {
      beforeEach(async () => {
        answer(200, { aired: [], upcoming: [] });
        session.signIn(person());
        open();
        await screen.findByText(/^Nothing new/);
      });

      it('should say so, with no sections', () => {
        expect(
          screen.getByText(
            'Nothing new. New episodes of the series on your list, and films you plan to watch, show up here.',
          ),
        ).toBeVisible();
        expect(screen.queryByRole('region')).toBeNull();
      });
    });

    describe('when there are new and coming episodes', () => {
      beforeEach(async () => {
        answer(
          200,
          {
            aired: [
              item('sev', 'Severance', '2026-12-18'),
              item('bear', 'The Bear', '2026-12-17', {
                season: 3,
                firstEpisode: 1,
                lastEpisode: 8,
                episodeCount: 8,
                seasonPremiere: true,
              }),
              item('fallout', 'Fallout', '2026-12-10', {
                season: 1,
                firstEpisode: 2,
                lastEpisode: 8,
                episodeCount: 5,
              }),
            ],
            upcoming: [
              item('sev', 'Severance', '2026-12-20', { firstEpisode: 7, lastEpisode: 7 }),
              item('andor', 'Andor', '2026-12-24', {
                season: 1,
                firstEpisode: 1,
                lastEpisode: 3,
                episodeCount: 3,
                seriesPremiere: true,
              }),
              item('bear', 'The Bear', '2027-01-15', {
                season: 4,
                firstEpisode: null,
                lastEpisode: null,
                episodeCount: 0,
                seasonPremiere: true,
              }),
            ],
          },
          'en-US',
        );
        session.signIn(person());
        open();
        await screen.findByRole('region', { name: 'Out now' });
      });

      it('should list the new ones, with their episodes and when they aired', () => {
        expect(rows('Out now')).toEqual([
          'Severance | S2 · E6 | Yesterday',
          'The Bear | Season 3 premiere · S3 · E1–8 | Thursday',
          'Fallout | S1 · E2–8 · 5 to watch | Dec 10',
        ]);
      });

      it('should list the coming ones, with when they air', () => {
        expect(rows('Coming up')).toEqual([
          'Severance | S2 · E7 | Tomorrow',
          'Andor | Series premiere · S1 · E1–3 | Thursday',
          'The Bear | Season 4 premiere | Jan 15',
        ]);
      });

      it('should give each date to machines too', () => {
        expect(section('Coming up').getByText('Tomorrow')).toHaveAttribute(
          'datetime',
          '2026-12-20',
        );
      });

      it('should mark the names with their language, for screen readers', () => {
        expect(section('Out now').getByRole('link', { name: 'Severance' })).toHaveAttribute(
          'lang',
          'en-US',
        );
      });

      it('should ask for the feed once', () => {
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(fetch.mock.calls[0]?.[0]).toBe('/v1/me/feed?country=US');
      });
    });

    describe('when a series is clicked', () => {
      beforeEach(async () => {
        answer(200, { aired: [item('sev', 'Severance', '2026-12-18')], upcoming: [] });
        session.signIn(person());
        open();
        await user.click(await screen.findByRole('link', { name: 'Severance' }));
      });

      it('should open its page with what is known of it', () => {
        expect(router.state.location.pathname).toBe('/title/sev');
        expect(router.state.location.state).toEqual({
          preview: { id: 'sev', mediaType: 'tv', name: 'Severance', year: 2022, coverUrl: null },
        });
      });
    });

    describe('when only coming episodes are known', () => {
      beforeEach(async () => {
        answer(200, { aired: [], upcoming: [item('sev', 'Severance', '2026-12-20')] });
        session.signIn(person());
        open();
        await screen.findByRole('region', { name: 'Coming up' });
      });

      it('should show only that section', () => {
        expect(screen.queryByRole('region', { name: 'Out now' })).toBeNull();
      });
    });

    describe('when a country is chosen in this browser', () => {
      beforeEach(async () => {
        localStorage.setItem('trackr-country', 'ES');
        serve({ aired: [], upcoming: [] });
        session.signIn(person());
        open();
        await screen.findByText(/Nothing new/);
      });

      afterEach(() => {
        localStorage.clear();
      });

      it('should ask where things stream there', () => {
        expect(fetch.mock.calls[0]?.[0]).toBe('/v1/me/feed?country=ES');
      });
    });

    describe('when new episodes stream on a service', () => {
      const logo = 'https://image.tmdb.org/t/p/w92/apple.jpg';

      beforeEach(async () => {
        serve({
          aired: [
            item('sev', 'Severance', '2026-12-18', {
              watchOn: { id: 350, name: 'Apple TV+', logoUrl: logo },
            }),
          ],
          upcoming: [],
        });
        session.signIn(person());
        open();
        await screen.findByRole('link', { name: 'Severance' });
      });

      it('should show its logo, named', () => {
        expect(screen.getByRole('img', { name: 'On Apple TV+' })).toHaveAttribute('src', logo);
      });

      it('should credit JustWatch, in a new tab', () => {
        expect(
          screen.getByRole('link', { name: 'JustWatch (opens in a new tab)' }),
        ).toHaveAttribute('href', 'https://www.justwatch.com');
      });
    });

    describe('when nothing says where it streams', () => {
      beforeEach(async () => {
        serve({ aired: [item('sev', 'Severance', '2026-12-18')], upcoming: [] });
        session.signIn(person());
        open();
        await screen.findByRole('link', { name: 'Severance' });
      });

      it('should show no logo and no credit', () => {
        expect(screen.queryByRole('img')).toBeNull();
        expect(screen.queryByRole('link', { name: /JustWatch/ })).toBeNull();
      });
    });

    describe('when films you plan to watch come out', () => {
      beforeEach(async () => {
        serve({
          aired: [film('dune', 'Dune: Part Three', '2026-12-18')],
          upcoming: [film('lights', 'Harbour Lights', '2026-12-31')],
        });
        session.signIn(person());
        open();
        await screen.findByRole('link', { name: 'Dune: Part Three' });
      });

      it('should say they are out, or in cinemas when', () => {
        expect([...rows('Out now'), ...rows('Coming up')]).toEqual([
          'Dune: Part Three | Released | Yesterday',
          'Harbour Lights | In cinemas | Dec 31',
        ]);
      });

      it('should offer no ✓: a film is marked on its page', () => {
        expect(screen.queryByRole('button', { name: /as watched/ })).toBeNull();
      });
    });

    describe('when new episodes are marked as watched', () => {
      beforeEach(async () => {
        serve({
          aired: [
            item('sev', 'Severance', '2026-12-18', {
              firstEpisode: 1,
              lastEpisode: 3,
              episodeCount: 3,
            }),
          ],
          upcoming: [item('sev', 'Severance', '2026-12-25', { firstEpisode: 4, lastEpisode: 4 })],
        });
        session.signIn(person());
        open();
        await user.click(
          await screen.findByRole('button', { name: 'Mark Severance S2 · E1–3 as watched' }),
        );
        await screen.findByText('Severance S2 · E1–3 marked as watched');
      });

      it('should mark those episodes, by number', () => {
        expect(writes()).toEqual([['PUT', '/v1/me/progress/sev', episodes(2, 1, 2, 3)]]);
      });

      it('should take the row away, leaving those coming', () => {
        expect(screen.queryByRole('region', { name: 'Out now' })).toBeNull();
        expect(rows('Coming up')).toEqual(['Severance | S2 · E4 | Friday']);
      });

      it('should offer Undo, and move there', () => {
        expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus();
      });

      it('should offer no ✓ for episodes still to come', () => {
        expect(screen.queryByRole('button', { name: /as watched/ })).toBeNull();
      });
    });

    describe('when some in the range were already watched, and the mark is undone', () => {
      beforeEach(async () => {
        serve(
          {
            aired: [
              item('sev', 'Severance', '2026-12-18', {
                firstEpisode: 1,
                lastEpisode: 4,
                episodeCount: 2,
              }),
            ],
            upcoming: [],
          },
          {
            watched: [
              { season: 2, episode: 2, watchedAt: '2026-12-10T20:00:00.000Z' },
              { season: 1, episode: 3, watchedAt: '2026-01-01T20:00:00.000Z' },
              { season: 2, episode: 3, watchedAt: '2026-12-11T20:00:00.000Z' },
            ],
          },
        );
        session.signIn(person());
        open();
        await user.click(
          await screen.findByRole('button', { name: 'Mark Severance S2 · E1–4 as watched' }),
        );
        await user.click(await screen.findByRole('button', { name: 'Undo' }));
        await screen.findByRole('link', { name: 'Severance' });
      });

      it('should mark and unmark only those left to watch', () => {
        expect(writes()).toEqual([
          ['PUT', '/v1/me/progress/sev', episodes(2, 1, 4)],
          ['DELETE', '/v1/me/progress/sev', episodes(2, 1, 4)],
        ]);
      });

      it('should put the row back, and say nothing more', () => {
        expect(rows('Out now')).toEqual(['Severance | S2 · E1–4 · 2 to watch | Yesterday']);
        expect(screen.getByRole('status')).toBeEmptyDOMElement();
      });
    });

    describe('when the episodes could not be marked', () => {
      beforeEach(async () => {
        serve({ aired: [item('sev', 'Severance', '2026-12-18')], upcoming: [] }, { writes: 503 });
        session.signIn(person());
        open();
        await user.click(
          await screen.findByRole('button', { name: 'Mark Severance S2 · E6 as watched' }),
        );
        await screen.findByText(/couldn’t be marked/);
      });

      it('should say so, and keep the row to try again', () => {
        expect(screen.getByRole('status')).toHaveTextContent(
          'It couldn’t be marked as watched. Try again.',
        );
        expect(
          screen.getByRole('button', { name: 'Mark Severance S2 · E6 as watched' }),
        ).toBeVisible();
      });
    });

    describe('when the mark could not be undone', () => {
      beforeEach(async () => {
        serve({ aired: [item('sev', 'Severance', '2026-12-18')], upcoming: [] });
        session.signIn(person());
        open();
        await user.click(
          await screen.findByRole('button', { name: 'Mark Severance S2 · E6 as watched' }),
        );
        serve({ aired: [], upcoming: [] }, { writes: 503 });
        await user.click(await screen.findByRole('button', { name: 'Undo' }));
        await screen.findByText(/couldn’t be put back/);
      });

      it('should say so, and offer Undo again', () => {
        expect(screen.getByRole('status')).toHaveTextContent('It couldn’t be put back. Try again.');
        expect(screen.getByRole('button', { name: 'Undo' })).toBeVisible();
        expect(screen.queryByRole('link', { name: 'Severance' })).toBeNull();
      });
    });

    describe('when another user signs in after one marked a row', () => {
      beforeEach(async () => {
        serve({ aired: [item('sev', 'Severance', '2026-12-18')], upcoming: [] });
        session.signIn(person());
        open();
        await user.click(
          await screen.findByRole('button', { name: 'Mark Severance S2 · E6 as watched' }),
        );
        await screen.findByRole('button', { name: 'Undo' });
        act(() => {
          session.signOut();
          session.signIn({ ...person(), id: '2', name: 'Bea' });
        });
        await screen.findByRole('link', { name: 'Severance' });
      });

      it('should show them the row, with nothing to undo', () => {
        expect(
          screen.getByRole('button', { name: 'Mark Severance S2 · E6 as watched' }),
        ).toBeVisible();
        expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
      });
    });

    describe('when the website is in Spanish', () => {
      beforeEach(async () => {
        answer(200, {
          aired: [item('sev', 'Separación', '2026-12-18')],
          upcoming: [
            item('bear', 'The Bear', '2027-01-15', {
              season: 4,
              firstEpisode: null,
              lastEpisode: null,
              episodeCount: 0,
              seasonPremiere: true,
            }),
          ],
        });
        session.signIn(person());
        openInSpanish();
        await screen.findByRole('region', { name: 'Ya disponible' });
      });

      it('should say it all in Spanish', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Novedades' })).toBeVisible();
        expect(rows('Ya disponible')).toEqual(['Separación | T2 · E6 | Ayer']);
        expect(rows('Próximamente')).toEqual(['The Bear | Estreno de la temporada 4 | 15 ene']);
      });
    });

    describe('when nobody is signed in and the website is in Spanish', () => {
      beforeEach(() => {
        openInSpanish();
      });

      it('should offer to sign in in Spanish', () => {
        expect(
          screen.getByText(
            'Inicia sesión para ver los episodios nuevos de las series que sigues y las películas que se estrenan.',
          ),
        ).toBeVisible();
        expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible();
      });
    });
  });
});
