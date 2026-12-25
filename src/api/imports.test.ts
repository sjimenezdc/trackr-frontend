import { ApiError } from './client';
import {
  applyImport,
  chooseImportRow,
  deleteImport,
  getImport,
  keepForAllImportRows,
  listImports,
  listImportSources,
  rejectedProblems,
  startImport,
} from './imports';

describe('imports', () => {
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;

  const asked = () => {
    const [url, init] = fetch.mock.calls[0] ?? [];
    return { url, method: init?.method ?? 'GET', body: init?.body };
  };
  const reply = (status: number, body: unknown) =>
    fetch.mockResolvedValue(
      status === 204
        ? new Response(null, { status })
        : new Response(JSON.stringify(body), {
            status,
            headers: { 'content-type': 'application/json' },
          }),
    );

  beforeEach(() => {
    fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal('fetch', fetch);
  });

  describe('listImportSources', () => {
    describe('when it answers', () => {
      beforeEach(() => {
        reply(200, { sources: [{ source: 'goodreads' }] });
      });

      it('should ask for the sources and return them', async () => {
        expect([await listImportSources(), asked().url]).toEqual([
          [{ source: 'goodreads' }],
          '/v1/import-sources',
        ]);
      });
    });
  });

  describe('listImports', () => {
    describe('when it answers', () => {
      beforeEach(() => {
        reply(200, { imports: [{ id: '1' }] });
      });

      it("should ask for the user's imports and return them", async () => {
        expect([await listImports(), asked().url]).toEqual([[{ id: '1' }], '/v1/me/imports']);
      });
    });
  });

  describe('startImport', () => {
    describe('when a file is uploaded', () => {
      const file = new Blob(['PK']);

      beforeEach(async () => {
        reply(202, { id: '1', status: 'matching' });
        await startImport('letterboxd', file, 'application/zip');
      });

      it('should post the file itself to the source, as the type given', () => {
        expect([asked(), fetch.mock.calls[0]?.[1]?.headers]).toEqual([
          { url: '/v1/me/imports?source=letterboxd', method: 'POST', body: file },
          { accept: 'application/json', 'content-type': 'application/zip' },
        ]);
      });
    });
  });

  describe('getImport', () => {
    describe.each([
      [{}, '/v1/me/imports/a%2Fb'],
      [{ cursor: '50', limit: 200 }, '/v1/me/imports/a%2Fb?cursor=50&limit=200'],
    ])('when asked with %j', (options, url) => {
      beforeEach(async () => {
        reply(200, { import: {}, rows: [], nextCursor: null });
        await getImport('a/b', options);
      });

      it(`should ask for ${url}`, () => {
        expect(asked().url).toBe(url);
      });
    });
  });

  describe('chooseImportRow', () => {
    describe('when a title is chosen', () => {
      beforeEach(async () => {
        reply(200, { position: 3 });
        await chooseImportRow('1', 3, { titleId: 't' });
      });

      it('should patch the row with the choice', () => {
        expect(asked()).toEqual({
          url: '/v1/me/imports/1/rows/3',
          method: 'PATCH',
          body: '{"titleId":"t"}',
        });
      });
    });
  });

  describe('keepForAllImportRows', () => {
    describe('when the list is kept everywhere', () => {
      beforeEach(async () => {
        reply(200, { id: '1' });
        await keepForAllImportRows('1', 'mine');
      });

      it('should post the choice', () => {
        expect(asked()).toEqual({
          url: '/v1/me/imports/1/keep',
          method: 'POST',
          body: '{"keep":"mine"}',
        });
      });
    });
  });

  describe('applyImport', () => {
    describe('when it is applied', () => {
      beforeEach(() => {
        reply(200, { import: { id: '1' }, results: { added: 2 } });
      });

      it('should post with no body, and return the import and results', async () => {
        expect([await applyImport('1'), asked()]).toEqual([
          { import: { id: '1' }, results: { added: 2 } },
          { url: '/v1/me/imports/1/apply', method: 'POST', body: undefined },
        ]);
      });
    });
  });

  describe('deleteImport', () => {
    describe('when it is deleted', () => {
      beforeEach(() => {
        reply(204, null);
      });

      it('should send a delete with no body', async () => {
        expect([await deleteImport('1'), asked()]).toEqual([
          undefined,
          { url: '/v1/me/imports/1', method: 'DELETE', body: undefined },
        ]);
      });
    });
  });

  describe('rejectedProblems', () => {
    const problems = [{ row: 2, file: null, reason: 'no_name', detail: null }];

    describe.each([
      [
        'a 422 with problems',
        new ApiError(422, { title: 'x', status: 422, problems } as never),
        problems,
      ],
      ['a 422 without', new ApiError(422, { type: 'about:blank', title: 'x', status: 422 }), []],
      ['a 409', new ApiError(409, { title: 'x', status: 409, problems } as never), []],
      ['another error', new Error('x'), []],
    ])('when the error is %s', (_label, error, expected) => {
      it('should give its problems', () => {
        expect(rejectedProblems(error)).toEqual(expected);
      });
    });
  });
});
