import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { getBookSeries, getTitle, listAdaptations } from '../../api/catalog';
import { getMyServices } from '../../api/services';
import { getTitleVideos } from '../../api/videos';
import { getWatchOptions } from '../../api/watch';
import { ApiError, type InLanguage } from '../../api/client';
import type { SeriesBooks, Title, TitleDetail, Video } from '../../api/types';
import { createSessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { TitlePage } from './TitlePage';
import { WAIT_MS } from './useInLanguage';

vi.mock('../../api/catalog');
// Where to watch is tested on its own; here it stays loading.
vi.mock('../../api/watch');
vi.mock('../../api/videos');
vi.mock('../../api/services');

/** An answer as the API gives it, in English. */
const inEnglish = <T,>(data: T) => ({ data, language: 'en-US' });

describe('TitlePage', () => {
  let router: ReturnType<typeof createMemoryRouter>;
  let user: ReturnType<typeof userEvent.setup>;

  const breakingBad: TitleDetail = {
    id: 'bb',
    mediaType: 'tv',
    name: 'Breaking Bad',
    originalName: null,
    year: 2008,
    status: 'finished',
    synopsis: 'A chemistry teacher.',
    synopsisLanguage: 'en-US',
    synopsisSource: null,
    coverUrl: 'https://image.tmdb.org/t/p/w500/bb.jpg',
    genres: [],
    score: null,
    completeness: 'full',
    externalIds: {},
    credits: {
      creators: [{ name: 'Vince Gilligan' }],
      cast: [{ name: 'Bryan Cranston', character: 'Walter White' }],
    },
    seasons: [{ number: 1, name: 'Season 1', episodeCount: 7, airDate: null, episodes: null }],
  };
  const stub: TitleDetail = {
    ...breakingBad,
    year: null,
    status: null,
    synopsis: null,
    synopsisLanguage: null,
    synopsisSource: null,
    coverUrl: null,
    completeness: 'stub',
    credits: null,
    seasons: [],
  };

  const settle = () => act(async () => {});
  const open = async (...addresses: (string | { pathname: string; state: unknown })[]) => {
    router = createMemoryRouter(
      [
        { path: '/', element: <h1>Home</h1> },
        { path: '/title/:titleId', element: <TitlePage /> },
      ],
      { initialEntries: addresses },
    );
    render(<RouterProvider router={router} />);
    await settle();
  };
  const heading = () => screen.getByRole('heading', { level: 1 });
  const status = () => screen.getByRole('status').textContent;
  const skeleton = () => screen.queryByTestId('title-skeleton');
  const retry = () => user.click(screen.getByRole('button', { name: 'Try again' }));
  const asked = () => vi.mocked(getTitle).mock.calls.map(([id]) => id);
  const signal = (index: number) => vi.mocked(getTitle).mock.calls[index]?.[1];

  beforeEach(() => {
    user = userEvent.setup();
    vi.mocked(getTitle).mockReset();
    vi.mocked(getWatchOptions).mockReturnValue(new Promise(() => {}));
    vi.mocked(getTitleVideos)
      .mockReset()
      .mockReturnValue(new Promise(() => {}));
    vi.mocked(listAdaptations)
      .mockReset()
      .mockReturnValue(new Promise(() => {}));
    vi.mocked(getBookSeries)
      .mockReset()
      .mockReturnValue(new Promise(() => {}));
    vi.mocked(getTitle).mockResolvedValue(inEnglish(breakingBad));
  });

  describe('title', () => {
    describe('when it is in Spanish', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockResolvedValue({
          data: {
            ...breakingBad,
            name: 'Breaking Bad: Spanish',
            synopsisLanguage: 'es-ES',
            seasons: [{ ...breakingBad.seasons[0]!, name: 'Temporada 1' }],
          },
          language: 'es-ES',
        });
        await open('/title/bb');
      });

      it('should mark its names and synopsis with it, for screen readers', () => {
        expect(heading()).toHaveAttribute('lang', 'es-ES');
        expect(screen.getByRole('status')).toHaveAttribute('lang', 'es-ES');
        expect(screen.getByText('Temporada 1')).toHaveAttribute('lang', 'es-ES');
        expect(screen.getByRole('region', { name: 'Synopsis' }).querySelector('p')).toHaveAttribute(
          'lang',
          'es-ES',
        );
      });
    });

    describe('when it is in Spanish, but its synopsis is the English one, from Wikipedia', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockResolvedValue({
          data: {
            ...breakingBad,
            name: 'Breaking Bad: Spanish',
            synopsisLanguage: 'en-US',
            synopsisSource: {
              name: 'Wikipedia',
              url: 'https://en.wikipedia.org/wiki/Breaking_Bad',
            },
          },
          language: 'es-ES',
        });
        await open('/title/bb');
      });

      it('should mark the synopsis as English, and credit it', () => {
        expect(heading()).toHaveAttribute('lang', 'es-ES');
        expect(screen.getByText('A chemistry teacher.')).toHaveAttribute('lang', 'en-US');
        expect(screen.getByRole('link', { name: /^Wikipedia/ })).toHaveAttribute(
          'href',
          'https://en.wikipedia.org/wiki/Breaking_Bad',
        );
      });
    });

    describe('when the website is in Spanish, and the API first answers in English', () => {
      beforeEach(async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        vi.mocked(getTitle)
          .mockResolvedValueOnce(inEnglish(breakingBad))
          .mockResolvedValue({
            data: {
              ...breakingBad,
              synopsis: 'Un profesor de química.',
              synopsisLanguage: 'es-ES',
            },
            language: 'es-ES',
          });
        router = createMemoryRouter([{ path: '/title/:titleId', element: <TitlePage /> }], {
          initialEntries: ['/title/bb'],
        });
        render(
          <WordsContext value={es}>
            <RouterProvider router={router} />
          </WordsContext>,
        );
        await settle();
        await act(() => vi.advanceTimersByTimeAsync(WAIT_MS));
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      it('should ask again a little later, and show it in Spanish', () => {
        expect(asked()).toEqual(['bb', 'bb']);
        expect(screen.getByText('Un profesor de química.')).toHaveAttribute('lang', 'es-ES');
      });
    });

    describe('when it has everything', () => {
      beforeEach(async () => {
        await open('/title/bb');
      });

      it('should ask for the title in the address, once', () => {
        expect(asked()).toEqual(['bb']);
      });

      it('should show what is known of it, but not its cast', () => {
        expect(heading()).toHaveTextContent('Breaking Bad');
        expect(screen.getByText('2008 · Vince Gilligan')).toBeVisible();
        expect(screen.getByRole('region', { name: 'Synopsis' })).toBeVisible();
        expect(screen.getByRole('region', { name: 'Seasons' })).toBeVisible();
        expect(screen.queryByRole('region', { name: 'Cast' })).toBeNull();
        expect(screen.getByRole('presentation')).toHaveAttribute('src', breakingBad.coverUrl);
      });

      it('should say that it is there', () => {
        expect(status()).toBe('Breaking Bad');
      });

      it('should have no skeleton left', () => {
        expect(skeleton()).not.toBeInTheDocument();
      });

      it('should name the tab after it', () => {
        expect(document.title).toBe('Breaking Bad · Trackr');
      });
    });

    describe('when it is a stub', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockResolvedValue(inEnglish(stub));
        await open('/title/bb');
      });

      it('should show its name and a gradient', () => {
        expect(heading()).toHaveTextContent('Breaking Bad');
        expect(screen.getByTestId('poster-fallback')).toBeInTheDocument();
      });

      it('should have no other blocks', () => {
        expect(screen.queryByRole('region')).not.toBeInTheDocument();
      });
    });

    describe('when it was merged into another', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockResolvedValue(inEnglish({ ...breakingBad, id: 'kept' }));
        await open('/', '/title/merged');
      });

      it("should show the kept title's address in place of this one", () => {
        expect(router.state.location.pathname).toBe('/title/kept');
        expect(router.state.historyAction).toBe('REPLACE');
      });

      it('should ask for the kept title, and show it', () => {
        expect(asked()).toEqual(['merged', 'kept']);
        expect(heading()).toHaveTextContent('Breaking Bad');
      });

      it('should go back to the page before it', async () => {
        await act(() => router.navigate(-1));

        expect(router.state.location.pathname).toBe('/');
      });
    });

    describe('when it was merged into another, which takes a while to load', () => {
      beforeEach(async () => {
        vi.mocked(getTitle)
          .mockResolvedValueOnce(inEnglish({ ...breakingBad, id: 'kept' }))
          .mockReturnValue(new Promise(() => {}));
        await open('/title/merged');
      });

      it('should keep showing its name meanwhile', () => {
        expect(asked()).toEqual(['merged', 'kept']);
        expect(heading()).toHaveTextContent('Breaking Bad');
      });
    });

    describe('when the address changes to another title', () => {
      beforeEach(async () => {
        await open('/title/bb');
        vi.mocked(getTitle).mockReturnValue(new Promise(() => {}));
        await act(() => router.navigate('/title/dune'));
      });

      it('should load that one', () => {
        expect(asked()).toEqual(['bb', 'dune']);
      });

      it('should not show the one before it meanwhile', () => {
        expect(screen.queryByRole('heading')).not.toBeInTheDocument();
        expect(document.title).toBe('Trackr');
      });
    });
  });

  describe('loading', () => {
    describe('when the title has not arrived', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockReturnValue(new Promise(() => {}));
        await open('/', '/title/bb');
      });

      it('should show a skeleton and say so', () => {
        expect(skeleton()).toBeInTheDocument();
        expect(status()).toBe('Loading…');
      });

      it('should stop if the visitor leaves', async () => {
        await act(() => router.navigate('/'));

        expect(signal(0)?.aborted).toBe(true);
      });
    });
  });

  describe('preview', () => {
    const preview = {
      id: 'bb',
      mediaType: 'tv',
      name: 'Breaking Bad (from the link)',
      year: 2008,
      coverUrl: 'https://image.tmdb.org/t/p/w500/link.jpg',
    };
    const fromLink = (state: unknown) => ({ pathname: '/title/bb', state });

    describe('when the link passed one and the title is loading', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockReturnValue(new Promise(() => {}));
        await open(fromLink({ preview }));
      });

      it('should show what it knows at once', () => {
        expect(heading()).toHaveTextContent('Breaking Bad (from the link)');
        expect(screen.getByText('2008')).toBeVisible();
        expect(screen.getByRole('presentation')).toHaveAttribute('src', preview.coverUrl);
      });

      it('should still say that it is loading', () => {
        expect(status()).toBe('Loading…');
        expect(screen.queryByRole('region')).not.toBeInTheDocument();
      });

      it('should have a skeleton only for the rest', () => {
        expect(screen.getByTestId('body-skeleton')).toBeInTheDocument();
        expect(skeleton()).not.toBeInTheDocument();
      });

      it('should name the tab already', () => {
        expect(document.title).toBe('Breaking Bad (from the link) · Trackr');
      });
    });

    describe('when the title arrives after it', () => {
      let shownHeading: HTMLElement;

      beforeEach(async () => {
        let resolve: (title: InLanguage<TitleDetail>) => void = () => {};
        vi.mocked(getTitle).mockReturnValue(new Promise((done) => (resolve = done)));
        await open(fromLink({ preview }));
        shownHeading = heading();
        await act(async () => resolve(inEnglish(breakingBad)));
      });

      it('should replace it with the title', () => {
        expect(heading()).toHaveTextContent('Breaking Bad');
        expect(screen.getByRole('region', { name: 'Synopsis' })).toBeVisible();
      });

      it('should keep the same heading, so that its focus stays', () => {
        expect(heading()).toBe(shownHeading);
      });
    });

    describe('when the title turns out not to exist', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockRejectedValue(new ApiError(404));
        await open(fromLink({ preview }));
      });

      it('should say so', () => {
        expect(heading()).toHaveTextContent('Title not found');
      });
    });

    describe.each([
      ['no state', null],
      ['a preview of another title', { preview: { ...preview, id: 'other' } }],
      ['a broken preview', { preview: { ...preview, mediaType: 'podcast' } }],
    ])('when the link passed %s', (_label, state) => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockReturnValue(new Promise(() => {}));
        await open(fromLink(state));
      });

      it('should show the skeleton', () => {
        expect(skeleton()).toBeInTheDocument();
        expect(screen.queryByRole('heading')).not.toBeInTheDocument();
      });
    });
  });

  describe('not found', () => {
    describe.each([400, 404])('when the API answers %i', (code) => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockRejectedValue(
          new ApiError(code, { title: 'x', status: code, detail: 'secret detail' } as never),
        );
        await open('/title/nope');
      });

      it('should say so', () => {
        expect(heading()).toHaveTextContent('Title not found');
        expect(document.title).toBe('Title not found · Trackr');
      });

      it('should not offer to try again', () => {
        expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
      });

      it('should not show technical details', () => {
        expect(document.body).not.toHaveTextContent('secret detail');
      });

      it('should offer the way to Home', async () => {
        await user.click(screen.getByRole('link', { name: 'Go to Home' }));

        expect(heading()).toHaveTextContent('Home');
      });
    });
  });

  describe('errors', () => {
    describe.each([
      ['there are too many requests', new ApiError(429), /^Too many requests\. Wait a moment/],
      ['the API fails', new ApiError(500), /^Something went wrong while loading/],
      ['there is no connection', new ApiError(null), /can’t be reached/],
      ['something else breaks', new Error('secret detail'), /^Something went wrong while loading/],
    ])('when %s', (_label, error, message) => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockRejectedValueOnce(error);
        await open('/title/bb');
      });

      it('should say so, as an alert', () => {
        expect(screen.getByRole('alert')).toHaveTextContent(message);
        expect(heading()).toHaveTextContent('Title not available');
      });

      it('should say nothing else to screen readers', () => {
        expect(status()).toBe('');
      });

      it('should load it on retry', async () => {
        await retry();

        expect(heading()).toHaveTextContent('Breaking Bad');
        expect(asked()).toEqual(['bb', 'bb']);
      });

      it('should keep the focus in the content on retry', async () => {
        await retry();

        expect(document.activeElement).toContainElement(heading());
        expect(document.body).not.toHaveFocus();
      });
    });
  });

  describe('your entry', () => {
    const nothingWatched = {
      kind: 'episodes',
      watched: [],
      watchedCount: 0,
      airedCount: 7,
      next: { season: 1, episode: 1, name: null, airDate: '2008-01-20' },
    };
    const allWatched = {
      ...nothingWatched,
      watched: Array.from({ length: 7 }, (_, index) => ({
        season: 1,
        episode: index + 1,
        watchedAt: '2026-12-24T10:00:00.000Z',
      })),
      watchedCount: 7,
      next: null,
    };
    const entry = {
      titleId: 'bb',
      status: 'planned',
      startedOn: null,
      finishedOn: null,
      notes: null,
      createdAt: '2026-12-24T10:00:00.000Z',
      updatedAt: '2026-12-24T10:00:00.000Z',
      currentPage: null,
      pageTotal: null,
      rating: null,
    };
    const answer = (body: unknown) =>
      new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

    /** Opens Breaking Bad's page signed in, the API answered by `fetch`. */
    function signIn(fetch: (url: string, init?: RequestInit) => Promise<Response>): void {
      const session = createSessionStore();
      session.signIn({ id: '1', name: 'Ana', picture: null, language: 'en-US' });
      vi.stubGlobal('fetch', fetch);
      router = createMemoryRouter([{ path: '/title/:titleId', element: <TitlePage /> }], {
        initialEntries: ['/title/bb'],
      });
      render(
        <SessionContext value={{ store: session, signInOffered: true }}>
          <RouterProvider router={router} />
        </SessionContext>,
      );
    }

    describe('when someone is signed in', () => {
      beforeEach(async () => {
        const session = createSessionStore();
        session.signIn({ id: '1', name: 'Ana', picture: null, language: 'en-US' });
        // No entry, and nothing watched.
        vi.stubGlobal(
          'fetch',
          vi.fn(async (url: string) => {
            const body = url.startsWith('/v1/me/progress/')
              ? { watched: [], watchedCount: 0, airedCount: 0, next: null }
              : {};
            return new Response(JSON.stringify(body), {
              headers: { 'content-type': 'application/json' },
            });
          }),
        );
        router = createMemoryRouter([{ path: '/title/:titleId', element: <TitlePage /> }], {
          initialEntries: ['/title/bb'],
        });
        render(
          <SessionContext value={{ store: session, signInOffered: true }}>
            <RouterProvider router={router} />
          </SessionContext>,
        );
        await screen.findByRole('region', { name: 'Not in your library yet' });
      });

      it('should say it is not on their list, with the buttons of its media type', () => {
        expect(screen.getByRole('button', { name: 'Start watching' })).toBeVisible();
      });

      it('should offer to mark a finished series as finished', () => {
        expect(
          screen.getByRole('button', { name: 'Already finished? Mark as finished' }),
        ).toBeVisible();
      });
    });

    describe('when the series is still airing (complete-series.md CS8)', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockResolvedValue(inEnglish({ ...breakingBad, status: 'ongoing' }));
        signIn(
          vi.fn(async (url: string) =>
            answer(url.startsWith('/v1/me/progress/') ? nothingWatched : {}),
          ),
        );
        await screen.findByRole('region', { name: 'Not in your library yet' });
      });

      it('should say it can be completed once it has ended, and not offer to', () => {
        expect(screen.getByText('You can complete it once it has ended.')).toBeVisible();
        expect(
          screen.queryByRole('button', { name: 'Already finished? Mark as finished' }),
        ).toBeNull();
      });
    });

    describe('when the series was cancelled', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockResolvedValue(inEnglish({ ...breakingBad, status: 'cancelled' }));
        signIn(async (url: string) =>
          answer(url.startsWith('/v1/me/progress/') ? nothingWatched : {}),
        );
        await screen.findByRole('region', { name: 'Not in your library yet' });
      });

      it('should offer to mark it as finished', () => {
        expect(
          screen.getByRole('button', { name: 'Already finished? Mark as finished' }),
        ).toBeVisible();
      });
    });

    describe('Add to list (lists.md SL8)', () => {
      let fetch: ReturnType<typeof vi.fn<(url: string, init?: RequestInit) => Promise<Response>>>;
      /** What saving the title to a list answers: its status, and the API's detail. */
      let saving: { status: number; detail?: string };
      const best = {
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
        contains: null,
      };
      const sheet = () => screen.getByRole('dialog');
      const saves = () =>
        fetch.mock.calls
          .filter(([, init]) => init?.method === 'PUT')
          .map(([url, init]) => [url, JSON.parse(String(init?.body)) as unknown]);

      /** Opens the sheet, picks Best of 2025, places the title first with a note, and adds it. */
      async function addFirst(): Promise<void> {
        await user.click(await screen.findByRole('button', { name: 'Add to list' }));
        await user.click(await within(sheet()).findByRole('button', { name: /^Best of 2025/ }));
        await user.click(within(sheet()).getByRole('radio', { name: '#1' }));
        await user.type(within(sheet()).getByRole('textbox', { name: /^Note/ }), 'The best');
        await user.click(within(sheet()).getByRole('button', { name: 'Add' }));
      }

      beforeEach(() => {
        saving = { status: 200 };
        fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url, init) => {
          if (url.startsWith('/v1/me/lists?')) return answer({ items: [best], nextCursor: null });
          if (init?.method === 'PUT' && url.startsWith('/v1/me/lists/'))
            return saving.status === 200
              ? answer({
                  position: 1,
                  note: 'The best',
                  addedAt: '2026-12-01T10:00:00.000Z',
                  title: breakingBad,
                  entry: null,
                })
              : new Response(JSON.stringify({ type: 'about:blank', title: 'Error', ...saving }), {
                  status: saving.status,
                  headers: { 'content-type': 'application/problem+json' },
                });
          return answer(url.startsWith('/v1/me/progress/') ? nothingWatched : {});
        });
      });

      describe('when the sheet is opened', () => {
        beforeEach(async () => {
          signIn(fetch);
          await user.click(await screen.findByRole('button', { name: 'Add to list' }));
          await within(sheet()).findByRole('button', { name: /^Best of 2025/ });
        });

        it('should ask for the lists with this title', () => {
          expect(fetch.mock.calls.map(([url]) => url)).toContain(
            '/v1/me/lists?limit=100&titleId=bb',
          );
        });
      });

      describe('when the title is added first with a note', () => {
        beforeEach(async () => {
          signIn(fetch);
          await addFirst();
          await screen.findByText('Added to Best of 2025 as #1.');
        });

        it('should save it there and say so, the sheet closed', () => {
          expect(saves()).toEqual([
            ['/v1/me/lists/l1/items/bb', { position: 1, note: 'The best' }],
          ]);
          expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
          expect(screen.getByRole('link', { name: 'Open list' })).toHaveAttribute(
            'href',
            '/lists/l1',
          );
        });
      });

      describe('when saving fails', () => {
        beforeEach(async () => {
          saving = { status: 500 };
          signIn(fetch);
          await addFirst();
        });

        it('should keep the sheet open, with the message', async () => {
          expect(await within(sheet()).findByRole('alert')).toHaveTextContent(
            'It couldn’t be added. Try again.',
          );
          expect(within(sheet()).getByRole('textbox', { name: /^Note/ })).toHaveValue('The best');
        });
      });

      describe('when the list is full', () => {
        beforeEach(async () => {
          saving = { status: 422, detail: 'A list can have at most 500 titles' };
          signIn(fetch);
          await addFirst();
        });

        it('should say so', async () => {
          expect(await within(sheet()).findByRole('alert')).toHaveTextContent(
            'This list has as many titles as there can be.',
          );
        });
      });
    });

    describe('when nobody is signed in', () => {
      beforeEach(async () => {
        await open('/title/bb');
      });

      it('should not offer Add to list', () => {
        expect(screen.queryByRole('button', { name: 'Add to list' })).not.toBeInTheDocument();
      });
    });

    describe('when a book with no status is opened', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockResolvedValue(
          inEnglish({
            ...stub,
            id: 'ak',
            mediaType: 'book',
            name: 'Anna Karenina',
            completeness: 'basic',
            pageCount: 660,
            series: null,
            otherNames: [],
            originalLanguage: 'ru',
            editionCount: null,
            readers: null,
            characters: [],
            places: [],
            wikipedia: null,
            authors: [],
          } as TitleDetail),
        );
        signIn(async (url: string) =>
          answer(
            url.startsWith('/v1/me/progress/')
              ? { kind: 'pages', currentPage: null, pageTotal: null, pageCount: 660 }
              : {},
          ),
        );
        await screen.findByRole('region', { name: 'Not in your library yet' });
      });

      it('should offer to mark it as finished: only a series waits until it has ended', async () => {
        expect(
          await screen.findByRole('button', { name: 'Already finished? Mark as finished' }),
        ).toBeVisible();
      });
    });

    describe('when a finished series is marked as finished (complete-series.md C2)', () => {
      let fetch: ReturnType<typeof vi.fn<(url: string, init?: RequestInit) => Promise<Response>>>;

      beforeEach(async () => {
        let completed = false;
        fetch = vi.fn(async (url: string, init?: RequestInit) => {
          if (init?.method === 'PUT') {
            completed = true;
            return answer({ ...entry, status: 'completed' });
          }
          if (!url.startsWith('/v1/me/progress/')) return answer({});
          // The API marked every episode with it.
          return answer(completed ? allWatched : nothingWatched);
        });
        signIn(fetch);
        await user.click(
          await screen.findByRole('button', { name: 'Already finished? Mark as finished' }),
        );
        await screen.findByText('7 of 7 episodes watched');
      });

      it('should load its episodes again, and show them all watched', () => {
        expect(fetch.mock.calls.filter(([url]) => url.startsWith('/v1/me/progress/'))).toHaveLength(
          2,
        );
        expect(screen.getByText('7 of 7 episodes watched')).toBeInTheDocument();
      });
    });
  });

  describe('where to watch', () => {
    const offers = (country: string, service: string) => ({
      country,
      link: `https://www.themoviedb.org/tv/1396-breaking-bad/watch?locale=${country}`,
      subscription: [{ id: service.length, name: service, logoUrl: null, url: null }],
      free: [],
      ads: [],
      rent: [],
      buy: [],
      fetchedAt: '2026-12-09T12:00:00.000Z',
      countries: ['ES', 'US'],
    });
    const countrySelect = () => screen.getByRole('combobox', { name: 'Country' });
    const askedCountries = () =>
      vi.mocked(getWatchOptions).mock.calls.map(([, country]) => country);

    afterEach(() => {
      localStorage.clear();
    });

    describe.each([
      ['GB', 'GB'],
      ['es', 'ES'],
      ['ZZ', 'ES'],
      ['Spain', 'ES'],
    ])('when "%s" was chosen in this browser before', (stored, asked) => {
      beforeEach(async () => {
        localStorage.setItem('trackr-country', stored);
        vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-ES']);
        vi.mocked(getWatchOptions).mockResolvedValue(offers(asked, 'Netflix'));
        await open('/title/bb');
      });

      it(`should ask for ${asked}`, () => {
        expect(askedCountries()).toEqual([asked]);
      });
    });

    describe('when someone signed in has services', () => {
      beforeEach(async () => {
        const session = createSessionStore();
        session.signIn({ id: '1', name: 'Ana', picture: null, language: 'en-US' });
        // Their entry and progress: none.
        vi.stubGlobal(
          'fetch',
          vi.fn(async (url: string) => {
            const body = url.startsWith('/v1/me/progress/')
              ? { watched: [], watchedCount: 0, airedCount: 0, next: null }
              : {};
            return new Response(JSON.stringify(body), {
              headers: { 'content-type': 'application/json' },
            });
          }),
        );
        vi.mocked(getMyServices).mockResolvedValue([4]);
        vi.mocked(getWatchOptions).mockResolvedValue({
          ...offers('US', 'Netflix'),
          subscription: [
            { id: 7, name: 'Netflix', logoUrl: null, url: null },
            { id: 4, name: 'Hulu', logoUrl: null, url: null },
          ],
        });
        router = createMemoryRouter([{ path: '/title/:titleId', element: <TitlePage /> }], {
          initialEntries: ['/title/bb'],
        });
        render(
          <SessionContext value={{ store: session, signInOffered: true }}>
            <RouterProvider router={router} />
          </SessionContext>,
        );
        await screen.findByRole('link', { name: /^Watch on/ });
        await user.click(screen.getByRole('button', { name: '+1 more ways to watch' }));
      });

      it('should start with theirs', () => {
        expect(screen.getByRole('link', { name: /^Watch on Hulu/ })).toBeVisible();
        expect(screen.getByRole('list', { name: 'Elsewhere' })).toHaveTextContent('Netflix');
      });
    });

    describe('when nobody is signed in', () => {
      beforeEach(async () => {
        vi.mocked(getWatchOptions).mockResolvedValue(offers('US', 'Netflix'));
        await open('/title/bb');
        await screen.findByRole('link', { name: /^Watch on/ });
      });

      it("should not ask for anyone's services", () => {
        expect(getMyServices).not.toHaveBeenCalled();
      });
    });

    describe('when another country is chosen', () => {
      let release: () => void;

      beforeEach(async () => {
        vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-ES']);
        vi.mocked(getWatchOptions).mockImplementation(async (_, country) => {
          if (country === 'US') await new Promise<void>((resolve) => (release = resolve));
          return offers(country, country === 'US' ? 'Hulu' : 'Netflix');
        });
        await open('/title/bb');
        await user.selectOptions(countrySelect(), 'United States');
      });

      it("should ask for it, and keep showing the last country's services until it comes", () => {
        expect(askedCountries()).toEqual(['ES', 'US']);
        expect(screen.getByRole('region', { name: 'Where to watch' })).toHaveAttribute(
          'aria-busy',
          'true',
        );
        expect(screen.getByText('Loading United States…')).toBeInTheDocument();
      });

      it('should show its services when they come, with the focus still on the select', async () => {
        await act(async () => release());

        expect(screen.getByRole('link', { name: /^Watch on Hulu/ })).toBeVisible();
        expect(countrySelect()).toHaveValue('US');
        expect(countrySelect()).toHaveFocus();
      });

      it('should remember it in this browser', () => {
        expect(localStorage.getItem('trackr-country')).toBe('US');
      });
    });

    describe('when another title is opened while its answer is coming', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockImplementation(async (id) => inEnglish({ ...breakingBad, id }));
        vi.mocked(getWatchOptions).mockImplementation((id, country) =>
          id === 'bb' ? Promise.resolve(offers(country, 'Netflix')) : new Promise(() => {}),
        );
        await open('/title/bb');
        await act(() => router.navigate('/title/other'));
      });

      it("should not show the first title's services for it", () => {
        expect(screen.queryByRole('link', { name: /^Watch on/ })).toBeNull();
        expect(screen.queryByRole('region', { name: 'Where to watch' })).toBeNull();
      });
    });

    describe('when another country cannot be loaded', () => {
      beforeEach(async () => {
        vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-ES']);
        vi.mocked(getWatchOptions).mockImplementation(async (_, country) => {
          if (country === 'US') throw new ApiError(429, null);
          return offers(country, 'Netflix');
        });
        await open('/title/bb');
        await user.selectOptions(countrySelect(), 'United States');
      });

      it('should say why in the panel, with the focus still on the select', () => {
        expect(screen.getByRole('alert')).toHaveTextContent('Too many requests.');
        expect(screen.queryByRole('link', { name: /^Watch on/ })).toBeNull();
        expect(countrySelect()).toHaveFocus();
      });
    });

    describe('when a series is opened in a Spanish browser', () => {
      beforeEach(async () => {
        vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-ES', 'en']);
        vi.mocked(getWatchOptions).mockResolvedValue({
          country: 'ES',
          link: 'https://www.themoviedb.org/tv/1396-breaking-bad/watch?locale=ES',
          subscription: [{ id: 8, name: 'Netflix', logoUrl: null, url: null }],
          free: [],
          ads: [],
          rent: [],
          buy: [],
          fetchedAt: '2026-12-09T12:00:00.000Z',
          countries: ['ES'],
        });
        await open('/title/bb');
      });

      it('should ask where it streams in Spain', () => {
        const asked = vi.mocked(getWatchOptions).mock.calls.map(([id, country]) => [id, country]);

        expect(asked).toEqual([['bb', 'ES']]);
      });

      it('should show it before the synopsis', () => {
        const watch = screen.getByRole('region', { name: 'Where to watch' });
        const synopsis = screen.getByRole('region', { name: 'Synopsis' });

        const order = watch.compareDocumentPosition(synopsis);

        expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.getByRole('link', { name: /^Watch on Netflix/ })).toBeVisible();
      });
    });

    describe('when a book is opened', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockResolvedValue(
          inEnglish({
            id: 'ak',
            mediaType: 'book',
            name: 'Anna Karenina',
            originalName: null,
            year: 1876,
            status: null,
            synopsis: null,
            synopsisLanguage: null,
            synopsisSource: null,
            coverUrl: null,
            genres: [],
            score: null,
            completeness: 'basic',
            externalIds: {},
            credits: null,
            pageCount: 660,
            series: null,
            otherNames: [],
            originalLanguage: 'ru',
            editionCount: null,
            readers: null,
            characters: [],
            places: [],
            wikipedia: null,
            authors: [],
          }),
        );
        await open('/title/bb');
      });

      it('should not ask, nor show it', () => {
        expect(getWatchOptions).not.toHaveBeenCalled();
        expect(screen.queryByRole('region', { name: 'Where to watch' })).toBeNull();
      });
    });

    describe('when it could not be loaded', () => {
      beforeEach(async () => {
        vi.mocked(getWatchOptions).mockRejectedValue(new ApiError(429, null));
        await open('/title/bb');
      });

      it('should say why, and still show the rest', () => {
        expect(screen.getByRole('alert')).toHaveTextContent('Too many requests.');
        expect(screen.getByRole('region', { name: 'Synopsis' })).toBeVisible();
      });
    });
  });

  describe('adaptations', () => {
    const dune: Title = {
      id: 'dune',
      mediaType: 'book',
      name: 'Dune',
      originalName: null,
      year: 1965,
      status: null,
      coverUrl: null,
      genres: [],
      score: null,
      completeness: 'basic',
      synopsis: null,
      externalIds: {},
      pageCount: null,
      series: null,
    };
    const asked = () => vi.mocked(listAdaptations).mock.calls.map(([id]) => id);

    describe('when a series is based on a book', () => {
      beforeEach(async () => {
        vi.mocked(listAdaptations).mockResolvedValue({
          data: { basedOn: [dune], adaptations: [] },
          language: 'es-ES',
        });
        await open('/title/bb');
      });

      it('should show it after the synopsis, its name in the language it came in', () => {
        const basedOn = screen.getByRole('region', { name: 'Based on' });
        const synopsis = screen.getByRole('region', { name: 'Synopsis' });

        expect(
          synopsis.compareDocumentPosition(basedOn) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(screen.getByRole('link', { name: 'Dune 1965 · Book' })).toHaveAttribute(
          'href',
          '/title/dune',
        );
        expect(asked()).toEqual(['bb']);
      });
    });

    describe('when its book is opened from it', () => {
      beforeEach(async () => {
        vi.mocked(listAdaptations).mockResolvedValue({
          data: { basedOn: [dune], adaptations: [] },
          language: 'en-US',
        });
        await open('/title/bb');
        vi.mocked(getTitle).mockReturnValue(new Promise(() => {}));
        await user.click(screen.getByRole('link', { name: 'Dune 1965 · Book' }));
      });

      it("should go to the book's page, showing its name while it loads", () => {
        expect([router.state.location.pathname, heading().textContent]).toEqual([
          '/title/dune',
          'Dune',
        ]);
      });
    });

    describe('when they are loading', () => {
      beforeEach(async () => {
        await open('/title/bb');
      });

      it('should show nothing for them', () => {
        expect(screen.queryByRole('region', { name: 'Based on' })).toBeNull();
        expect(screen.getByRole('region', { name: 'Synopsis' })).toBeVisible();
      });
    });

    describe('when they could not be loaded', () => {
      beforeEach(async () => {
        vi.mocked(listAdaptations).mockRejectedValue(new ApiError(500, null));
        await open('/title/bb');
      });

      it('should show nothing for them, and no error', () => {
        expect(screen.queryByRole('region', { name: 'Based on' })).toBeNull();
        expect(screen.queryByRole('alert')).toBeNull();
      });
    });

    describe('when it was merged into another', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockResolvedValue(inEnglish({ ...breakingBad, id: 'kept' }));
        await open('/title/bb');
      });

      it('should ask for the kept one', () => {
        expect(asked()).toEqual(['kept']);
      });
    });

    describe('when it is an anime', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockResolvedValue(
          inEnglish({ ...breakingBad, mediaType: 'anime' } as TitleDetail),
        );
        await open('/title/bb');
      });

      it('should not ask', () => {
        expect(listAdaptations).not.toHaveBeenCalled();
      });
    });
  });

  describe('book series', () => {
    const book = (id: string, name: string, position: string) =>
      ({
        id,
        mediaType: 'book',
        name,
        originalName: null,
        year: null,
        status: null,
        coverUrl: null,
        genres: [],
        score: null,
        completeness: 'stub',
        synopsis: null,
        externalIds: {},
        pageCount: null,
        series: { name: 'Dune', position },
      }) as Title;
    const messiah = {
      ...book('messiah', 'Dune Messiah', '2'),
      synopsis: 'Twelve years on.',
      synopsisLanguage: null,
      synopsisSource: null,
      externalIds: {},
      completeness: 'full',
    } as TitleDetail;
    const DUNE: SeriesBooks = {
      name: 'Dune',
      total: 3,
      books: [
        { position: '1', title: book('dune', 'Dune', '1') },
        { position: '2', title: book('messiah', 'Dune Messiah', '2') },
        { position: '3', title: book('children', 'Children of Dune', '3') },
      ],
    };
    const asked = () => vi.mocked(getBookSeries).mock.calls.map(([id]) => id);
    const seriesLine = () => screen.getByText('Book 2 of the Dune series');

    beforeEach(() => {
      vi.mocked(getTitle).mockResolvedValue(inEnglish(messiah));
    });

    describe('when a book is in a series', () => {
      beforeEach(async () => {
        vi.mocked(getBookSeries).mockResolvedValue({ data: DUNE, language: 'en-US' });
        vi.mocked(listAdaptations).mockResolvedValue({
          data: {
            basedOn: [],
            adaptations: [{ ...book('d2', 'Dune: Part Two', '1'), mediaType: 'movie' } as Title],
          },
          language: 'en-US',
        });
        await open('/title/messiah');
      });

      it('should show it after the synopsis, before the adaptations', () => {
        const synopsis = screen.getByRole('region', { name: 'Synopsis' });
        const series = screen.getByRole('region', { name: 'The Dune series' });
        const adaptations = screen.getByRole('region', { name: 'Adaptations' });

        expect([
          synopsis.compareDocumentPosition(series) & Node.DOCUMENT_POSITION_FOLLOWING,
          series.compareDocumentPosition(adaptations) & Node.DOCUMENT_POSITION_FOLLOWING,
        ]).toEqual([Node.DOCUMENT_POSITION_FOLLOWING, Node.DOCUMENT_POSITION_FOLLOWING]);
        expect(asked()).toEqual(['messiah']);
      });

      it("should make the header's series line a link to it", () => {
        expect(seriesLine().closest('a')).toHaveAttribute('href', '#book-series');
      });
    });

    describe('when the next book is opened from it', () => {
      beforeEach(async () => {
        vi.mocked(getBookSeries).mockResolvedValue({ data: DUNE, language: 'en-US' });
        await open('/title/messiah');
        vi.mocked(getTitle).mockReturnValue(new Promise(() => {}));
        await user.click(screen.getByRole('link', { name: 'Children of Dune Book 3' }));
      });

      it('should go to its page, showing its name while it loads', () => {
        expect([router.state.location.pathname, heading().textContent]).toEqual([
          '/title/children',
          'Children of Dune',
        ]);
      });
    });

    describe.each([
      ['loading', () => new Promise<never>(() => {})],
      ['failed', () => Promise.reject(new ApiError(500, null))],
      [
        'only this book',
        () =>
          Promise.resolve({
            data: { ...DUNE, total: 1, books: [DUNE.books[1]!] },
            language: 'en-US',
          }),
      ],
    ])('when the series has %s', (_, answer) => {
      beforeEach(async () => {
        vi.mocked(getBookSeries).mockImplementation(answer);
        await open('/title/messiah');
      });

      it('should show nothing for it, no error, and the series line as text', () => {
        expect(screen.queryByRole('region', { name: 'The Dune series' })).toBeNull();
        expect(screen.queryByRole('alert')).toBeNull();
        expect(seriesLine().closest('a')).toBeNull();
      });
    });

    describe('when it was merged into another', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockResolvedValue(inEnglish({ ...messiah, id: 'kept' }));
        await open('/title/messiah');
      });

      it('should ask for the kept one', () => {
        expect(asked()).toEqual(['kept']);
      });
    });

    describe('when it is not a book', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockResolvedValue(inEnglish(breakingBad));
        await open('/title/bb');
      });

      it('should not ask', () => {
        expect(getBookSeries).not.toHaveBeenCalled();
      });
    });
  });

  describe('trailers', () => {
    const trailer: Video = {
      key: 'HhesaQXLuRY',
      name: 'Official Trailer',
      type: 'trailer',
      language: 'en',
      official: true,
      publishedAt: '2013-07-16T16:00:00.000Z',
      shape: 'wide',
    };
    const button = () => screen.queryByRole('button', { name: /^Trailer/ });

    describe('when the title has videos', () => {
      beforeEach(async () => {
        vi.mocked(getTitleVideos).mockResolvedValue({
          videos: [trailer, { ...trailer, key: 'XZ8daibM3AE', type: 'clip' }],
          fetchedAt: '2026-12-25T12:00:00.000Z',
        });
        await open('/title/bb');
      });

      it('should offer the trailer, with how many videos there are', () => {
        expect(button()).toHaveAccessibleName('Trailer 2 videos');
      });

      it("should ask for that title's", () => {
        expect(vi.mocked(getTitleVideos).mock.calls.map(([id]) => id)).toEqual(['bb']);
      });
    });

    describe.each([
      ['has no videos', () => Promise.resolve({ videos: [], fetchedAt: null })],
      ['cannot be loaded', () => Promise.reject(new ApiError(500, null))],
    ])('when it %s', (_, answer) => {
      beforeEach(async () => {
        vi.mocked(getTitleVideos).mockImplementation(answer);
        await open('/title/bb');
      });

      it('should show no button, and no error', () => {
        expect([button(), screen.queryByRole('alert')]).toEqual([null, null]);
      });
    });

    describe('when a book is opened', () => {
      beforeEach(async () => {
        vi.mocked(getTitle).mockResolvedValue(
          inEnglish({ ...breakingBad, mediaType: 'book' } as unknown as TitleDetail),
        );
        await open('/title/bb');
      });

      it('should not ask', () => {
        expect(getTitleVideos).not.toHaveBeenCalled();
      });
    });
  });
});
