import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { getBookSeries, getTitle, listAdaptations } from '../../api/catalog';
import { getTitleVideos } from '../../api/videos';
import { getWatchOptions } from '../../api/watch';
import type { SeriesProgress, TitleDetail } from '../../api/types';
import { createSessionStore, type SessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { TitlePage } from './TitlePage';

vi.mock('../../api/catalog');
// Where to watch and the videos are tested on their own; here they stay loading.
vi.mock('../../api/watch');
vi.mock('../../api/videos');

/** An answer as the API gives it, in English. */
const inEnglish = <T,>(data: T) => ({ data, language: 'en-US' });

describe('useYourSeasons', () => {
  const NOW = Date.parse('2026-12-05T12:00:00Z');
  let user: ReturnType<typeof userEvent.setup>;
  let session: SessionStore;
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;
  /** Answers by method and path, in turn; a missing one never answers. */
  let answers: Record<string, (Response | number)[]>;

  const series: TitleDetail = {
    id: 'bb',
    mediaType: 'tv',
    name: 'Breaking Bad',
    originalName: null,
    year: 2008,
    status: 'finished',
    synopsis: null,
    synopsisLanguage: null,
    synopsisSource: null,
    coverUrl: null,
    genres: [],
    score: null,
    completeness: 'full',
    externalIds: {},
    credits: null,
    seasons: [
      {
        number: 1,
        name: 'Season 1',
        episodeCount: 2,
        airDate: '2008-01-20',
        episodes: [
          { number: 1, name: 'Pilot', runtimeMinutes: null, airDate: '2008-01-20' },
          { number: 2, name: 'Cat', runtimeMinutes: null, airDate: '2008-01-27' },
        ],
      },
    ],
  };
  const progress = (...watched: [number, number][]): SeriesProgress => ({
    kind: 'episodes',
    watched: watched.map(([season, episode]) => ({
      season,
      episode,
      watchedAt: '2026-12-01T00:00:00.000Z',
    })),
    watchedCount: watched.length,
    airedCount: 2,
    next: null,
  });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': status < 300 ? 'application/json' : 'application/problem+json' },
    });
  const person = { id: '1', name: 'Ana', picture: null, language: 'en-US' };
  const sent = (method: string, path: string) =>
    fetch.mock.calls
      .filter(([url, init]) => url === path && (init?.method ?? 'GET') === method)
      .map(([, init]) => (init?.body === undefined ? undefined : JSON.parse(String(init.body))));
  const check = (episode: number) =>
    screen.getByRole('checkbox', { name: `Watched: Season 1, episode ${episode}`, hidden: true });
  const status = () => screen.getByRole('combobox', { name: 'Status' });
  /** Waits until `ready` is true. */
  const until = (ready: () => boolean) =>
    waitFor(() => {
      if (!ready()) throw new Error('not yet');
    });

  async function open(title: TitleDetail = series, signedIn = true): Promise<void> {
    vi.mocked(getTitle).mockResolvedValue(inEnglish(title));
    if (signedIn) session.signIn(person);
    const router = createMemoryRouter([{ path: '/title/:titleId', element: <TitlePage /> }], {
      initialEntries: [`/title/${title.id}`],
    });
    render(
      <SessionContext value={{ store: session, signInOffered: true }}>
        <RouterProvider router={router} />
      </SessionContext>,
    );
    await act(async () => {});
    // Open the season, as someone would to see its episodes.
    document.querySelectorAll('details').forEach((details) => (details.open = true));
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    user = userEvent.setup();
    session = createSessionStore();
    vi.mocked(getWatchOptions).mockReturnValue(new Promise(() => {}));
    vi.mocked(getTitleVideos).mockReturnValue(new Promise(() => {}));
    vi.mocked(listAdaptations).mockReturnValue(new Promise(() => {}));
    vi.mocked(getBookSeries).mockReturnValue(new Promise(() => {}));
    answers = {
      'GET /v1/me/progress/bb': [json(progress([1, 1]))],
      'GET /v1/me/entries/bb': [json({ entry: entry('planned') })],
    };
    fetch = vi.fn<typeof globalThis.fetch>(async (url, init) => {
      const next = answers[`${init?.method ?? 'GET'} ${String(url)}`]?.shift();
      if (next === undefined) return new Promise<Response>(() => {});
      return typeof next === 'number' ? new Response(null, { status: next }) : next;
    });
    vi.stubGlobal('fetch', fetch);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function entry(status: string) {
    return {
      titleId: 'bb',
      status,
      startedOn: null,
      finishedOn: null,
      notes: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
  }

  describe('useYourSeasons', () => {
    describe('when a signed-in user opens a series', () => {
      beforeEach(async () => {
        await open();
        await screen.findAllByRole('checkbox', { hidden: true });
      });

      it('should check what they have watched', () => {
        expect([check(1), check(2)].map((box) => (box as HTMLInputElement).checked)).toEqual([
          true,
          false,
        ]);
      });
    });

    describe('when an episode is checked', () => {
      beforeEach(async () => {
        await open();
        await screen.findAllByRole('checkbox', { hidden: true });
        answers['PUT /v1/me/progress/bb'] = [204];
        answers['GET /v1/me/progress/bb'] = [json(progress([1, 1], [1, 2]))];
        answers['GET /v1/me/entries/bb'] = [json({ entry: entry('completed') })];
        await user.click(check(2));
        await until(() => (check(2) as HTMLInputElement).checked);
      });

      it('should mark exactly that one', () => {
        expect(sent('PUT', '/v1/me/progress/bb')).toEqual([
          { episodes: [{ season: 1, episode: 2 }] },
        ]);
      });

      it('should load the status again, as marking can change it', async () => {
        await waitFor(() => expect(status()).toHaveDisplayValue('Completed'));
      });
    });

    describe('when an episode is unchecked', () => {
      beforeEach(async () => {
        await open();
        await screen.findAllByRole('checkbox', { hidden: true });
        answers['DELETE /v1/me/progress/bb'] = [204];
        answers['GET /v1/me/progress/bb'] = [json(progress())];
        await user.click(check(1));
        await until(() => !(check(1) as HTMLInputElement).checked);
      });

      it('should unmark exactly that one, never everything', () => {
        expect(sent('DELETE', '/v1/me/progress/bb')).toEqual([
          { episodes: [{ season: 1, episode: 1 }] },
        ]);
      });
    });

    describe('when the season is marked', () => {
      beforeEach(async () => {
        await open();
        await screen.findAllByRole('checkbox', { hidden: true });
        answers['PUT /v1/me/progress/bb'] = [204];
        answers['GET /v1/me/progress/bb'] = [json(progress([1, 1], [1, 2]))];
        await user.click(screen.getByRole('button', { name: 'Mark all 2', hidden: true }));
        await until(() => (check(2) as HTMLInputElement).checked);
      });

      it('should mark that season as a range', () => {
        expect(sent('PUT', '/v1/me/progress/bb')).toEqual([
          { range: { first: { season: 1 }, last: { season: 1 } } },
        ]);
      });
    });

    describe('when a change is saving', () => {
      beforeEach(async () => {
        await open();
        await screen.findAllByRole('checkbox', { hidden: true });
        await user.click(check(2));
      });

      it('should say so, and nothing can be changed', () => {
        expect(check(1)).toBeDisabled();
        expect(screen.getAllByRole('status').some((node) => node.textContent === 'Saving…')).toBe(
          true,
        );
      });
    });

    describe('when a change fails', () => {
      beforeEach(async () => {
        await open();
        await screen.findAllByRole('checkbox', { hidden: true });
        answers['PUT /v1/me/progress/bb'] = [json({ title: 'Error', status: 500 }, 500)];
        await user.click(check(2));
        await screen.findByRole('button', { name: 'Try again' });
      });

      it('should show what is saved, and can be changed again', () => {
        expect(check(2)).not.toBeChecked();
        expect(check(2)).toBeEnabled();
      });
    });

    describe('when a change fails and Try again is pressed', () => {
      beforeEach(async () => {
        await open();
        await screen.findAllByRole('checkbox', { hidden: true });
        answers['PUT /v1/me/progress/bb'] = [json({ title: 'Error', status: 500 }, 500), 204];
        answers['GET /v1/me/progress/bb'] = [json(progress([1, 1], [1, 2]))];
        await user.click(check(2));
        await user.click(await screen.findByRole('button', { name: 'Try again' }));
        await until(() => (check(2) as HTMLInputElement).checked);
      });

      it('should ask for the same change again', () => {
        expect(sent('PUT', '/v1/me/progress/bb')).toEqual([
          { episodes: [{ season: 1, episode: 2 }] },
          { episodes: [{ season: 1, episode: 2 }] },
        ]);
      });
    });

    describe('when the progress fails to load, and Try again is pressed', () => {
      beforeEach(async () => {
        answers['GET /v1/me/progress/bb'] = [
          json({ title: 'Error', status: 500 }, 500),
          json(progress([1, 1])),
        ];
        await open();
        await screen.findByText('Your progress couldn’t load.');
        await user.click(screen.getByRole('button', { name: 'Try again' }));
        await screen.findAllByRole('checkbox', { hidden: true });
      });

      it('should load it again, and check what is watched', () => {
        expect(sent('GET', '/v1/me/progress/bb')).toHaveLength(2);
        expect(check(1)).toBeChecked();
      });
    });

    describe('when a series in progress is opened', () => {
      beforeEach(async () => {
        answers['GET /v1/me/progress/bb'] = [
          json({
            ...progress([1, 1]),
            next: { season: 1, episode: 2, name: 'Cat', airDate: null },
          }),
        ];
        answers['GET /v1/me/entries/bb'] = [json({ entry: entry('in_progress') })];
        await open();
        await screen.findByRole('button', { name: 'Mark S1 E2 watched' });
      });

      it('should say how far, in the bar', () => {
        expect(screen.getByText('1 of 2 episodes watched')).toBeInTheDocument();
      });
    });

    describe('when the next episode is marked from the bar', () => {
      beforeEach(async () => {
        answers['GET /v1/me/progress/bb'] = [
          json({
            ...progress([1, 1]),
            next: { season: 1, episode: 2, name: 'Cat', airDate: null },
          }),
          json(progress([1, 1], [1, 2])),
        ];
        answers['GET /v1/me/entries/bb'] = [json({ entry: entry('in_progress') })];
        answers['PUT /v1/me/progress/bb'] = [204];
        await open();
        await user.click(await screen.findByRole('button', { name: 'Mark S1 E2 watched' }));
        await screen.findByText('2 of 2 episodes watched');
      });

      it('should mark that one episode', () => {
        expect(sent('PUT', '/v1/me/progress/bb')).toEqual([
          { episodes: [{ season: 1, episode: 2 }] },
        ]);
      });
    });

    describe('when marking from the bar fails', () => {
      beforeEach(async () => {
        answers['GET /v1/me/progress/bb'] = [
          json({
            ...progress([1, 1]),
            next: { season: 1, episode: 2, name: 'Cat', airDate: null },
          }),
        ];
        answers['GET /v1/me/entries/bb'] = [json({ entry: entry('in_progress') })];
        answers['PUT /v1/me/progress/bb'] = [json({ title: 'Error', status: 500 }, 500)];
        await open();
        await user.click(await screen.findByRole('button', { name: 'Mark S1 E2 watched' }));
        await screen.findByText('Your progress couldn’t be saved. Try again.');
      });

      it('should say why in the bar only', () => {
        expect(screen.getByRole('region', { name: 'In your library' })).toHaveTextContent(
          'Your progress couldn’t be saved. Try again.',
        );
        expect(screen.getAllByText('Your progress couldn’t be saved. Try again.')).toHaveLength(1);
      });
    });

    describe("when Up next's Watched is pressed and it fails", () => {
      beforeEach(async () => {
        answers['GET /v1/me/progress/bb'] = [
          json({
            ...progress([1, 1]),
            next: { season: 1, episode: 2, name: 'Cat', airDate: null },
          }),
        ];
        answers['GET /v1/me/entries/bb'] = [json({ entry: entry('in_progress') })];
        answers['PUT /v1/me/progress/bb'] = [json({ title: 'Error', status: 500 }, 500)];
        await open();
        await user.click(await screen.findByRole('button', { name: 'Watched' }));
        await screen.findByRole('button', { name: 'Try again' });
      });

      it('should have marked that one episode', () => {
        expect(sent('PUT', '/v1/me/progress/bb')).toEqual([
          { episodes: [{ season: 1, episode: 2 }] },
        ]);
      });

      it('should say why in the seasons, not in the bar', () => {
        expect(screen.getByRole('region', { name: 'In your library' })).not.toHaveTextContent(
          'Your progress couldn’t be saved.',
        );
        expect(screen.getByText('Up next').parentElement).toHaveTextContent(
          'Your progress couldn’t be saved. Try again',
        );
      });
    });

    describe('when a mark is saved but loading the progress again fails', () => {
      beforeEach(async () => {
        await open();
        await screen.findAllByRole('checkbox', { hidden: true });
        answers['PUT /v1/me/progress/bb'] = [204];
        answers['GET /v1/me/progress/bb'] = [json({ title: 'Error', status: 500 }, 500)];
        answers['GET /v1/me/entries/bb'] = [json({ entry: entry('in_progress') })];
        await user.click(check(2));
        await screen.findByRole('button', { name: 'Try again' });
      });

      it('should still load the status again, as it may have changed', async () => {
        await waitFor(() => expect(status()).toHaveDisplayValue('In progress'));
      });
    });

    describe('when the status was changed here, and then an episode is marked', () => {
      beforeEach(async () => {
        await open();
        await screen.findAllByRole('checkbox', { hidden: true });
        answers['PUT /v1/me/entries/bb'] = [json(entry('paused'))];
        await user.selectOptions(status(), 'Paused');
        await until(
          () =>
            (status() as HTMLSelectElement).value === 'paused' &&
            !status().hasAttribute('disabled'),
        );
        answers['PUT /v1/me/progress/bb'] = [204];
        answers['GET /v1/me/progress/bb'] = [json(progress([1, 1], [1, 2]))];
        answers['GET /v1/me/entries/bb'] = [json({ entry: entry('in_progress') })];
        await user.click(check(2));
      });

      it('should show the status the mark gave it', async () => {
        await waitFor(() => expect(status()).toHaveDisplayValue('In progress'));
      });
    });

    describe('when the last episode of the season has not aired', () => {
      beforeEach(async () => {
        const season = series.seasons[0]!;
        answers['GET /v1/me/progress/bb'] = [json(progress([1, 1], [1, 2]))];
        await open({
          ...series,
          seasons: [
            {
              ...season,
              episodeCount: 3,
              episodes: [
                ...season.episodes!,
                { number: 3, name: 'Later', runtimeMinutes: null, airDate: '2026-12-06' },
              ],
            },
          ],
        });
        await screen.findAllByRole('checkbox', { hidden: true });
      });

      it('should count only what aired: all of it is watched', () => {
        expect(screen.getByRole('button', { name: 'Unmark all', hidden: true })).toBeVisible();
      });
    });

    describe('when the title is an anime', () => {
      beforeEach(async () => {
        await open({ ...series, mediaType: 'anime', format: 'series', runtimeMinutes: null });
      });

      it('should count as a series', async () => {
        expect(await screen.findAllByRole('checkbox', { hidden: true })).toHaveLength(2);
      });
    });

    describe('when the title is a film', () => {
      beforeEach(async () => {
        // A film has no seasons at all, as the API sends it.
        const film = { ...series, mediaType: 'movie' as const, runtimeMinutes: null };
        Reflect.deleteProperty(film, 'seasons');
        await open(film);
        await screen.findByRole('combobox', { name: 'Status' });
      });

      it('should not ask for progress', () => {
        expect(sent('GET', '/v1/me/progress/bb')).toEqual([]);
      });
    });

    describe('when nobody is signed in', () => {
      beforeEach(async () => {
        await open(series, false);
      });

      it('should have nothing to check, and ask nothing', () => {
        expect(screen.queryByRole('checkbox', { hidden: true })).toBeNull();
        expect(fetch).not.toHaveBeenCalled();
      });
    });

    describe('when the progress fails to load', () => {
      beforeEach(async () => {
        answers['GET /v1/me/progress/bb'] = [json({ title: 'Error', status: 500 }, 500)];
        await open();
        await screen.findByRole('combobox', { name: 'Status' });
      });

      it('should show the seasons, with nothing to check', () => {
        expect(screen.getByRole('heading', { name: 'Season 1' })).toBeInTheDocument();
        expect(screen.queryByRole('checkbox', { hidden: true })).toBeNull();
      });
    });
  });
});
