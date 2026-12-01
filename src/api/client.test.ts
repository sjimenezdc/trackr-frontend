import { ApiError, getJson } from './client';

describe('client', () => {
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;

  const reply = (status: number, body: string, type = 'application/json') =>
    fetch.mockImplementation(
      async () => new Response(body, { status, headers: { 'content-type': type } }),
    );
  const request = () => getJson('/v1/any', {});
  const failure = () => request().catch((error: unknown) => error);

  beforeEach(() => {
    fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal('fetch', fetch);
  });

  describe('getJson', () => {
    describe('when the API answers', () => {
      beforeEach(() => {
        reply(200, '{"items":[1]}');
      });

      it('should return the body', async () => {
        expect(await request()).toEqual({ items: [1] });
      });

      it('should ask the same origin, for JSON', async () => {
        await request();

        expect(fetch).toHaveBeenCalledWith('/v1/any', {
          headers: { accept: 'application/json' },
          signal: undefined,
        });
      });
    });

    describe.each([
      ['nothing', {}, '/v1/any'],
      ['values', { q: 'dune', limit: 5 }, '/v1/any?q=dune&limit=5'],
      ['something undefined', { q: 'dune', type: undefined }, '/v1/any?q=dune'],
      ['special characters', { q: 'a&b=c #1+ ō' }, '/v1/any?q=a%26b%3Dc+%231%2B+%C5%8D'],
    ])('when the query has %s', (_label, query, url) => {
      beforeEach(() => {
        reply(200, '{}');
      });

      it(`should ask for ${url}`, async () => {
        await getJson('/v1/any', query);

        expect(fetch.mock.calls[0]?.[0]).toBe(url);
      });
    });

    describe.each([400, 404, 429, 500, 503])('when the API answers %i with a problem', (status) => {
      const problem = { type: 'https://trackr.app/problems/x', title: 'X', status, detail: 'Why' };

      beforeEach(() => {
        reply(status, JSON.stringify(problem), 'application/problem+json');
      });

      it('should throw ApiError with it', async () => {
        expect(await failure()).toMatchObject({
          name: 'ApiError',
          status,
          problem,
          message: 'Why',
        });
      });
    });

    describe.each([
      ['an HTML page', 502, '<html>Bad gateway</html>'],
      ['nothing', 500, ''],
      ['JSON that is not a problem', 500, '{"error":"x"}'],
      ['JSON that is not an object', 500, 'null'],
      ['a problem without a status', 500, '{"title":"X"}'],
    ])('when the error is %s', (_label, status, body) => {
      beforeEach(() => {
        reply(status, body);
      });

      it('should throw ApiError with the status only', async () => {
        expect(await failure()).toMatchObject({ name: 'ApiError', status, problem: null });
      });
    });

    describe('when a successful answer is not JSON', () => {
      beforeEach(() => {
        reply(200, '<!doctype html>', 'text/html');
      });

      it('should throw ApiError', async () => {
        expect(await failure()).toMatchObject({ name: 'ApiError', status: 200, problem: null });
      });
    });

    describe('when there is no connection', () => {
      const cause = new TypeError('Failed to fetch');

      beforeEach(() => {
        fetch.mockRejectedValue(cause);
      });

      it('should throw ApiError without a status', async () => {
        const error = await failure();

        expect(error).toBeInstanceOf(ApiError);
        expect(error).toMatchObject({ status: null, problem: null, cause });
      });
    });

    describe('when it is aborted before the answer', () => {
      let controller: AbortController;

      beforeEach(() => {
        controller = new AbortController();
        fetch.mockImplementation(async (_url, init) => {
          controller.abort();
          init?.signal?.throwIfAborted();
          return new Response('{}');
        });
      });

      it('should throw AbortError, not ApiError', async () => {
        await expect(getJson('/v1/any', {}, controller.signal)).rejects.toMatchObject({
          name: 'AbortError',
        });
      });
    });

    describe('when it is aborted while the answer arrives', () => {
      let controller: AbortController;

      beforeEach(() => {
        controller = new AbortController();
        const response = new Response('{}');
        vi.spyOn(response, 'json').mockImplementation(async () => {
          controller.abort();
          throw new DOMException('Aborted', 'AbortError');
        });
        fetch.mockResolvedValue(response);
      });

      it('should throw AbortError, not ApiError', async () => {
        await expect(getJson('/v1/any', {}, controller.signal)).rejects.toMatchObject({
          name: 'AbortError',
        });
      });
    });
  });
});
