import { listDiscover, listMyDiscover } from './discover';

describe('discover', () => {
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;
  let controller: AbortController;
  const problem = (status: number, detail: string) =>
    new Response(JSON.stringify({ status, title: 'Problem', detail }), {
      status,
      headers: { 'content-type': 'application/problem+json' },
    });

  beforeEach(() => {
    fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal('fetch', fetch);
    controller = new AbortController();
  });

  describe('listDiscover', () => {
    describe('when the API answers', () => {
      const body = {
        trending: [{ id: 'dune-3', name: 'Dune: Parte tres' }],
        books: [],
        unavailable: ['books'],
      };

      beforeEach(() => {
        fetch.mockResolvedValue(
          new Response(JSON.stringify(body), { headers: { 'content-language': 'es-ES' } }),
        );
      });

      it('should return the rows and the language they are in', async () => {
        expect(await listDiscover()).toEqual({ data: body, language: 'es-ES' });
      });

      it('should ask for them, with the signal', async () => {
        await listDiscover({ signal: controller.signal });

        expect(fetch).toHaveBeenCalledWith(
          '/v1/discover',
          expect.objectContaining({ signal: controller.signal }),
        );
      });
    });

    describe('when every source failed', () => {
      beforeEach(() => {
        fetch.mockResolvedValue(problem(503, 'Try again later'));
      });

      it('should throw ApiError with what the API said', async () => {
        await expect(listDiscover()).rejects.toMatchObject({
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
        await expect(listDiscover({ signal: controller.signal })).rejects.toMatchObject({
          name: 'AbortError',
        });
      });
    });
  });

  describe('listMyDiscover', () => {
    describe('when the API answers', () => {
      const body = {
        trending: [],
        books: [{ id: 'atomic', name: 'Hábitos Atómicos' }],
        services: {
          titles: [{ id: 'ray-gunn', name: 'Ray Gunn' }],
          hasServices: true,
          country: 'ES',
        },
        unavailable: [],
      };

      beforeEach(() => {
        fetch.mockResolvedValue(
          new Response(JSON.stringify(body), { headers: { 'content-language': 'es-ES' } }),
        );
      });

      it('should return the rows and the language they are in', async () => {
        expect(await listMyDiscover({ country: 'ES' })).toEqual({ data: body, language: 'es-ES' });
      });

      it('should ask for the country, with the signal', async () => {
        await listMyDiscover({ country: 'ES', signal: controller.signal });

        expect(fetch).toHaveBeenCalledWith(
          '/v1/me/discover?country=ES',
          expect.objectContaining({ signal: controller.signal }),
        );
      });
    });

    describe('when the user is not signed in', () => {
      beforeEach(() => {
        fetch.mockResolvedValue(problem(401, 'Sign in'));
      });

      it('should throw ApiError with the status', async () => {
        await expect(listMyDiscover({ country: 'ES' })).rejects.toMatchObject({
          name: 'ApiError',
          status: 401,
        });
      });
    });

    describe('when the country is refused', () => {
      beforeEach(() => {
        fetch.mockResolvedValue(problem(400, 'country must match ^[A-Z]{2}$'));
      });

      it('should throw ApiError with what the API said', async () => {
        await expect(listMyDiscover({ country: 'Spain' })).rejects.toMatchObject({
          name: 'ApiError',
          status: 400,
          problem: expect.objectContaining({ detail: 'country must match ^[A-Z]{2}$' }),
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
        await expect(
          listMyDiscover({ country: 'ES', signal: controller.signal }),
        ).rejects.toMatchObject({ name: 'AbortError' });
      });
    });
  });
});
