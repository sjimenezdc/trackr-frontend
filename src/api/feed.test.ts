import { listFeed, markFeedItem } from './feed';
import type { FeedItem } from './types';

describe('feed', () => {
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;
  let controller: AbortController;

  beforeEach(() => {
    fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal('fetch', fetch);
    controller = new AbortController();
  });

  describe('listFeed', () => {
    describe('when the API answers', () => {
      const body = {
        aired: [{ title: { id: 'severance' }, airDate: '2026-12-18', season: 2 }],
        upcoming: [{ title: { id: 'the-bear' }, airDate: '2027-01-15', season: 4 }],
      };

      beforeEach(() => {
        fetch.mockResolvedValue(
          new Response(JSON.stringify(body), { headers: { 'content-language': 'es-ES' } }),
        );
      });

      it('should return both lists and the language they are in', async () => {
        expect(await listFeed()).toEqual({ data: body, language: 'es-ES' });
      });

      it('should ask for the feed, with the signal', async () => {
        await listFeed({ signal: controller.signal });

        expect(fetch).toHaveBeenCalledWith(
          '/v1/me/feed',
          expect.objectContaining({ signal: controller.signal }),
        );
      });
    });

    describe('when a country is given', () => {
      beforeEach(() => {
        fetch.mockResolvedValue(new Response(JSON.stringify({ aired: [], upcoming: [] })));
      });

      it('should ask where things stream there', async () => {
        await listFeed({ country: 'ES' });

        expect(fetch).toHaveBeenCalledWith('/v1/me/feed?country=ES', expect.anything());
      });
    });

    describe('when the user is not signed in', () => {
      beforeEach(() => {
        fetch.mockResolvedValue(
          new Response(JSON.stringify({ status: 401, title: 'Unauthorized' }), {
            status: 401,
            headers: { 'content-type': 'application/problem+json' },
          }),
        );
      });

      it('should throw ApiError with the status', async () => {
        await expect(listFeed()).rejects.toMatchObject({ name: 'ApiError', status: 401 });
      });
    });

    describe('when the API fails with a problem', () => {
      beforeEach(() => {
        fetch.mockResolvedValue(
          new Response(
            JSON.stringify({ status: 503, title: 'Unavailable', detail: 'Try again later' }),
            { status: 503, headers: { 'content-type': 'application/problem+json' } },
          ),
        );
      });

      it('should throw ApiError with what the API said', async () => {
        await expect(listFeed()).rejects.toMatchObject({
          name: 'ApiError',
          status: 503,
          problem: expect.objectContaining({ detail: 'Try again later' }),
        });
      });
    });

    describe('when it is aborted', () => {
      beforeEach(() => {
        fetch.mockImplementation(async (_url, init) => {
          controller.abort();
          init?.signal?.throwIfAborted();
          return new Response('{}');
        });
      });

      it('should throw AbortError', async () => {
        await expect(listFeed({ signal: controller.signal })).rejects.toMatchObject({
          name: 'AbortError',
        });
      });
    });
  });

  describe('markFeedItem', () => {
    const item = (fields: Partial<FeedItem>) =>
      ({
        title: { id: 'sev' },
        airDate: '2026-12-18',
        season: 2,
        firstEpisode: 1,
        lastEpisode: 3,
        episodeCount: 3,
        ...fields,
      }) as FeedItem;
    const calls = () =>
      fetch.mock.calls.map(([url, init]) => [init?.method ?? 'GET', url, init?.body ?? null]);
    const body = (...numbers: number[]) =>
      JSON.stringify({ episodes: numbers.map((episode) => ({ season: 2, episode })) });

    describe('when every episode in the range is left to watch', () => {
      beforeEach(async () => {
        fetch.mockImplementation(async () => new Response(null, { status: 204 }));
        const undo = await markFeedItem(item({}));
        await undo();
      });

      it('should mark them by number, and unmark the same', () => {
        expect(calls()).toEqual([
          ['PUT', '/v1/me/progress/sev', body(1, 2, 3)],
          ['DELETE', '/v1/me/progress/sev', body(1, 2, 3)],
        ]);
      });
    });

    describe('when some in the range are watched already', () => {
      beforeEach(async () => {
        fetch.mockImplementation(async (_url, init) =>
          init?.method
            ? new Response(null, { status: 204 })
            : new Response(
                JSON.stringify({
                  kind: 'episodes',
                  watched: [
                    { season: 2, episode: 2, watchedAt: '2026-12-10T20:00:00.000Z' },
                    { season: 1, episode: 3, watchedAt: '2026-01-10T20:00:00.000Z' },
                  ],
                }),
              ),
        );
        await markFeedItem(item({ episodeCount: 2 }));
      });

      it('should ask which, and mark only the others of that season', () => {
        expect(calls()).toEqual([
          ['GET', '/v1/me/progress/sev', null],
          ['PUT', '/v1/me/progress/sev', body(1, 3)],
        ]);
      });
    });

    describe('when the item is a film', () => {
      it('should refuse, asking nothing', async () => {
        await expect(
          markFeedItem(item({ season: null, firstEpisode: null, lastEpisode: null })),
        ).rejects.toThrow('Only an item with episodes can be marked');
        expect(fetch).not.toHaveBeenCalled();
      });
    });
  });
});
