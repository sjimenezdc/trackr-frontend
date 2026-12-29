import {
  ApiError,
  deleteJson,
  getJson,
  onUnauthorized,
  patchJson,
  postFile,
  postJson,
  putJson,
  setApiBaseUrl,
  setBearerToken,
  setRequestLanguage,
} from './client';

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

    describe('when there is no session', () => {
      const problem = {
        type: 'https://trackr.app/problems/unauthorized',
        title: 'Unauthorized',
        status: 401,
        detail: 'A valid bearer token or session is required',
      };

      beforeEach(() => {
        reply(401, JSON.stringify(problem), 'application/problem+json');
      });

      it('should throw ApiError with status 401', async () => {
        await expect(getJson('/v1/me', {})).rejects.toMatchObject({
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

  describe('postJson', () => {
    describe('when the API answers with a body', () => {
      beforeEach(() => {
        reply(201, '{"user":{"id":"1"}}');
      });

      it('should send the body as JSON, and return the answer', async () => {
        expect(await postJson('/v1/sessions', { idToken: 'abc' })).toEqual({ user: { id: '1' } });
        expect(fetch).toHaveBeenCalledWith('/v1/sessions', {
          method: 'POST',
          headers: { accept: 'application/json', 'content-type': 'application/json' },
          body: '{"idToken":"abc"}',
          signal: undefined,
        });
      });
    });

    describe('when the API answers with a problem', () => {
      beforeEach(() => {
        reply(401, '{"title":"Unauthorized","status":401}', 'application/problem+json');
      });

      it('should throw ApiError', async () => {
        await expect(postJson('/v1/sessions', {})).rejects.toMatchObject({
          name: 'ApiError',
          status: 401,
        });
      });
    });
  });

  describe('postFile', () => {
    describe('when a file is sent', () => {
      const file = new Blob(['a,b\n1,2\n']);

      beforeEach(() => {
        reply(202, '{"id":"1"}');
      });

      it('should send it as the body, with its content type and the query, and return the answer', async () => {
        expect(await postFile('/v1/me/imports', { source: 'goodreads' }, file, 'text/csv')).toEqual(
          {
            id: '1',
          },
        );
        expect(fetch).toHaveBeenCalledWith('/v1/me/imports?source=goodreads', {
          method: 'POST',
          headers: { accept: 'application/json', 'content-type': 'text/csv' },
          body: file,
          signal: undefined,
        });
      });
    });

    describe('when the API answers with a problem', () => {
      beforeEach(() => {
        reply(413, '{"title":"Content Too Large","status":413}', 'application/problem+json');
      });

      it('should throw ApiError', async () => {
        await expect(
          postFile('/v1/me/imports', {}, new Blob([]), 'text/csv'),
        ).rejects.toMatchObject({
          name: 'ApiError',
          status: 413,
        });
      });
    });
  });

  describe('setRequestLanguage', () => {
    afterEach(() => {
      setRequestLanguage(null);
    });

    describe('when a language is set', () => {
      beforeEach(() => {
        reply(200, '{}');
        setRequestLanguage('es-ES');
      });

      it('should ask the API in it, reading and writing', async () => {
        await getJson('/v1/any', {});
        await putJson('/v1/any', { a: 1 });

        expect(
          fetch.mock.calls.map(([, init]) => new Headers(init?.headers).get('accept-language')),
        ).toEqual(['es-ES', 'es-ES']);
      });
    });

    describe('when it is set back to none', () => {
      beforeEach(() => {
        reply(200, '{}');
        setRequestLanguage('es-ES');
        setRequestLanguage(null);
      });

      it("should leave the header to the browser's", async () => {
        await getJson('/v1/any', {});

        expect(new Headers(fetch.mock.calls[0]?.[1]?.headers).has('accept-language')).toBe(false);
      });
    });
  });

  describe('patchJson', () => {
    describe('when the API answers with a body', () => {
      beforeEach(() => {
        reply(200, '{"language":"es-ES"}');
      });

      it('should PATCH the body as JSON, and return the answer', async () => {
        const result = await patchJson('/v1/me', { language: 'es-ES' });

        expect([result, fetch.mock.calls[0]?.[1]?.method, fetch.mock.calls[0]?.[1]?.body]).toEqual([
          { language: 'es-ES' },
          'PATCH',
          '{"language":"es-ES"}',
        ]);
      });
    });
  });

  describe('putJson', () => {
    describe('when the API answers with a body', () => {
      beforeEach(() => {
        reply(200, '{"status":"planned"}');
      });

      it('should return the answer', async () => {
        expect(await putJson('/v1/me/entries/1', { status: 'planned' })).toEqual({
          status: 'planned',
        });
      });

      it('should send the body as JSON, and no Authorization: the browser sends the cookie', async () => {
        await putJson('/v1/me/entries/1', { status: 'planned' });

        expect(fetch).toHaveBeenCalledWith('/v1/me/entries/1', {
          method: 'PUT',
          headers: {
            accept: 'application/json',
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
        expect(await putJson('/v1/me/progress/1', {})).toBeUndefined();
      });
    });

    describe('when the API answers with a problem', () => {
      beforeEach(() => {
        reply(404, '{"title":"Not Found","status":404}', 'application/problem+json');
      });

      it('should throw ApiError', async () => {
        await expect(putJson('/v1/me/progress/1', {})).rejects.toMatchObject({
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

      it('should send it as JSON', async () => {
        await deleteJson('/v1/me/progress/1', { episodes: [] });

        expect(fetch).toHaveBeenCalledWith('/v1/me/progress/1', {
          method: 'DELETE',
          headers: {
            accept: 'application/json',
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
        await deleteJson('/v1/me/entries/1', undefined);

        expect(fetch).toHaveBeenCalledWith('/v1/me/entries/1', {
          method: 'DELETE',
          headers: { accept: 'application/json' },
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
        await expect(deleteJson('/v1/me/progress/1', {})).rejects.toMatchObject({
          name: 'ApiError',
          status: 400,
        });
      });
    });
  });

  describe('onUnauthorized', () => {
    let listener: ReturnType<typeof vi.fn<(path: string) => void>>;
    let unsubscribe: () => void;

    beforeEach(() => {
      listener = vi.fn<(path: string) => void>();
      unsubscribe = onUnauthorized(listener);
    });

    afterEach(() => {
      unsubscribe();
    });

    describe('when an answer is 401', () => {
      beforeEach(async () => {
        reply(401, '{"title":"Unauthorized","status":401}', 'application/problem+json');
        await getJson('/v1/me/entries', { status: 'paused' }).catch(() => {});
      });

      it('should tell the listeners which path, without the query', () => {
        expect(listener).toHaveBeenCalledExactlyOnceWith('/v1/me/entries');
      });
    });

    describe('when a 401 is not JSON', () => {
      beforeEach(async () => {
        reply(401, '<html>', 'text/html');
        await putJson('/v1/me/progress/1', {}).catch(() => {});
      });

      it('should still tell them', () => {
        expect(listener).toHaveBeenCalledExactlyOnceWith('/v1/me/progress/1');
      });
    });

    describe.each([403, 404, 500])('when an answer is %i', (status) => {
      beforeEach(async () => {
        reply(status, `{"title":"Problem","status":${status}}`, 'application/problem+json');
        await getJson('/v1/me', {}).catch(() => {});
      });

      it('should tell nobody', () => {
        expect(listener).not.toHaveBeenCalled();
      });
    });

    describe('when a listener has unsubscribed', () => {
      beforeEach(async () => {
        unsubscribe();
        reply(401, '{"title":"Unauthorized","status":401}', 'application/problem+json');
        await getJson('/v1/me', {}).catch(() => {});
      });

      it('should not tell it', () => {
        expect(listener).not.toHaveBeenCalled();
      });
    });

    describe('when the API is elsewhere and answers 401', () => {
      beforeEach(async () => {
        setApiBaseUrl('https://api.example.com');
        reply(401, '{"title":"Unauthorized","status":401}', 'application/problem+json');
        await getJson('/v1/me', {}).catch(() => {});
      });

      afterEach(() => {
        setApiBaseUrl(undefined);
      });

      it('should tell them the path alone', () => {
        expect(listener).toHaveBeenCalledExactlyOnceWith('/v1/me');
      });
    });
  });

  describe('setApiBaseUrl', () => {
    afterEach(() => {
      setApiBaseUrl(undefined);
    });

    describe('when the API is elsewhere', () => {
      beforeEach(() => {
        reply(200, '{}');
        setApiBaseUrl('https://api.example.com');
      });

      it('should ask it, reading, writing and uploading', async () => {
        await getJson('/v1/search', { q: 'dune' });
        await putJson('/v1/any', { a: 1 });
        await postFile('/v1/me/imports', {}, new Blob(['x']), 'text/csv');

        expect(fetch.mock.calls.map(([url]) => url)).toEqual([
          'https://api.example.com/v1/search?q=dune',
          'https://api.example.com/v1/any',
          'https://api.example.com/v1/me/imports',
        ]);
      });
    });

    describe('when it is given with a final slash', () => {
      beforeEach(() => {
        reply(200, '{}');
        setApiBaseUrl('http://10.0.2.2:3000/');
      });

      it('should not double it', async () => {
        await getJson('/v1/me', {});

        expect(fetch.mock.calls[0]?.[0]).toBe('http://10.0.2.2:3000/v1/me');
      });
    });

    describe('when it is unset', () => {
      beforeEach(() => {
        reply(200, '{}');
        setApiBaseUrl('https://api.example.com');
        setApiBaseUrl(undefined);
      });

      it('should ask its own origin', async () => {
        await getJson('/v1/me', {});

        expect(fetch.mock.calls[0]?.[0]).toBe('/v1/me');
      });
    });
  });

  describe('setBearerToken', () => {
    afterEach(() => {
      setBearerToken(null);
    });

    describe('when a token is set', () => {
      beforeEach(() => {
        reply(200, '{}');
        setBearerToken('session-secret');
      });

      it('should send it with every request, reading, writing and uploading', async () => {
        await getJson('/v1/any', {});
        await deleteJson('/v1/any', undefined);
        await postFile('/v1/me/imports', {}, new Blob(['x']), 'text/csv');

        expect(
          fetch.mock.calls.map(([, init]) => new Headers(init?.headers).get('authorization')),
        ).toEqual(['Bearer session-secret', 'Bearer session-secret', 'Bearer session-secret']);
      });
    });

    describe('when it is set back to none', () => {
      beforeEach(() => {
        reply(200, '{}');
        setBearerToken('session-secret');
        setBearerToken(null);
      });

      it('should send no authorization', async () => {
        await getJson('/v1/any', {});

        expect(new Headers(fetch.mock.calls[0]?.[1]?.headers).has('authorization')).toBe(false);
      });
    });
  });
});
