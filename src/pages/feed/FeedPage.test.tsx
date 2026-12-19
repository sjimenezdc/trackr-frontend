import { render, screen, within } from '@testing-library/react';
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
    ...fields,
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
          screen.getByText('Sign in to see new episodes of the series you track.'),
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
          screen.getByText('Sign in to see new episodes of the series you track.'),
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
          screen.getByText('Nothing new. New episodes of the series on your list show up here.'),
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
        await screen.findByRole('region', { name: 'New episodes' });
      });

      it('should list the new ones, with their episodes and when they aired', () => {
        expect(rows('New episodes')).toEqual([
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
        expect(section('New episodes').getByRole('link', { name: 'Severance' })).toHaveAttribute(
          'lang',
          'en-US',
        );
      });

      it('should ask for the feed once', () => {
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(fetch.mock.calls[0]?.[0]).toBe('/v1/me/feed');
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
        expect(screen.queryByRole('region', { name: 'New episodes' })).toBeNull();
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
        await screen.findByRole('region', { name: 'Episodios nuevos' });
      });

      it('should say it all in Spanish', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Novedades' })).toBeVisible();
        expect(rows('Episodios nuevos')).toEqual(['Separación | T2 · E6 | Ayer']);
        expect(rows('Próximamente')).toEqual(['The Bear | Estreno de la temporada 4 | 15 ene']);
      });
    });

    describe('when nobody is signed in and the website is in Spanish', () => {
      beforeEach(() => {
        openInSpanish();
      });

      it('should offer to sign in in Spanish', () => {
        expect(
          screen.getByText('Inicia sesión para ver los episodios nuevos de las series que sigues.'),
        ).toBeVisible();
        expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible();
      });
    });
  });
});
