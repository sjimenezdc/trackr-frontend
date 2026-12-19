import { listFeed } from './feed';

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
});
