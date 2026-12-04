import { ApiError, deleteJson, getJson, putJson } from './client';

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

    describe('when there is a token', () => {
      beforeEach(() => {
        reply(200, '{}');
      });

      it('should send it as a bearer token', async () => {
        await getJson('/v1/me', {}, { token: 'abc.def.ghi' });

        expect(fetch).toHaveBeenCalledWith('/v1/me', {
          headers: { accept: 'application/json', authorization: 'Bearer abc.def.ghi' },
          signal: undefined,
        });
      });
    });

    describe('when the token is empty', () => {
      beforeEach(() => {
        reply(200, '{}');
      });

      it('should not send a header', async () => {
        await getJson('/v1/me', {}, { token: '' });

        expect(fetch.mock.calls[0]?.[1]).toEqual({
          headers: { accept: 'application/json' },
          signal: undefined,
        });
      });
    });

    describe('when the token is refused', () => {
      const problem = {
        type: 'https://trackr.app/problems/unauthorized',
        title: 'Unauthorized',
        status: 401,
        detail: 'A valid bearer token is required',
      };

      beforeEach(() => {
        reply(401, JSON.stringify(problem), 'application/problem+json');
      });

      it('should throw ApiError with status 401', async () => {
        await expect(getJson('/v1/me', {}, { token: 'old' })).rejects.toMatchObject({
          name: 'ApiError',
          status: 401,
          problem,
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
        await expect(getJson('/v1/any', {}, { signal: controller.signal })).rejects.toMatchObject({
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
        await expect(getJson('/v1/any', {}, { signal: controller.signal })).rejects.toMatchObject({
          name: 'AbortError',
        });
      });
    });
  });

  describe('putJson', () => {
    describe('when the API answers with a body', () => {
      beforeEach(() => {
        reply(200, '{"status":"planned"}');
      });

      it('should return the answer', async () => {
        expect(await putJson('/v1/me/entries/1', { status: 'planned' }, { token: 't' })).toEqual({
          status: 'planned',
        });
      });

      it('should send the body as JSON, with the token', async () => {
        await putJson('/v1/me/entries/1', { status: 'planned' }, { token: 't' });

        expect(fetch).toHaveBeenCalledWith('/v1/me/entries/1', {
          method: 'PUT',
          headers: {
            accept: 'application/json',
            authorization: 'Bearer t',
            'content-type': 'application/json',
          },
          body: '{"status":"planned"}',
          signal: undefined,
        });
      });
    });

    describe('when the API answers 204', () => {
      beforeEach(() => {
        fetch.mockImplementation(async () => new Response(null, { status: 204 }));
      });

      it('should return undefined', async () => {
        expect(await putJson('/v1/me/progress/1', {}, { token: 't' })).toBeUndefined();
      });
    });

    describe('when the API answers with a problem', () => {
      beforeEach(() => {
        reply(404, '{"title":"Not Found","status":404}', 'application/problem+json');
      });

      it('should throw ApiError', async () => {
        await expect(putJson('/v1/me/progress/1', {}, { token: 't' })).rejects.toMatchObject({
          name: 'ApiError',
          status: 404,
        });
      });
    });

    describe('when it is aborted before the answer', () => {
      let controller: AbortController;

      beforeEach(() => {
        controller = new AbortController();
        fetch.mockImplementation(async (_url, init) => {
          controller.abort();
          init?.signal?.throwIfAborted();
          return new Response(null, { status: 204 });
        });
      });

      it('should throw AbortError, not ApiError', async () => {
        await expect(putJson('/v1/any', {}, { signal: controller.signal })).rejects.toMatchObject({
          name: 'AbortError',
        });
      });
    });
  });

  describe('deleteJson', () => {
    describe('when there is a body', () => {
      beforeEach(() => {
        fetch.mockImplementation(async () => new Response(null, { status: 204 }));
      });

      it('should send it as JSON, with the token', async () => {
        await deleteJson('/v1/me/progress/1', { episodes: [] }, { token: 't' });

        expect(fetch).toHaveBeenCalledWith('/v1/me/progress/1', {
          method: 'DELETE',
          headers: {
            accept: 'application/json',
            authorization: 'Bearer t',
            'content-type': 'application/json',
          },
          body: '{"episodes":[]}',
          signal: undefined,
        });
      });
    });

    describe('when there is no body', () => {
      beforeEach(() => {
        fetch.mockImplementation(async () => new Response(null, { status: 204 }));
      });

      it('should send none, and no content type', async () => {
        await deleteJson('/v1/me/entries/1', undefined, { token: 't' });

        expect(fetch).toHaveBeenCalledWith('/v1/me/entries/1', {
          method: 'DELETE',
          headers: { accept: 'application/json', authorization: 'Bearer t' },
          body: undefined,
          signal: undefined,
        });
      });
    });

    describe('when the API answers with a problem', () => {
      beforeEach(() => {
        reply(400, '{"title":"Bad Request","status":400}', 'application/problem+json');
      });

      it('should throw ApiError', async () => {
        await expect(deleteJson('/v1/me/progress/1', {}, { token: 't' })).rejects.toMatchObject({
          name: 'ApiError',
          status: 400,
        });
      });
    });
  });
});
