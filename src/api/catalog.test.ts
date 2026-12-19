import { getBookSeries, getTitle, listAdaptations, searchTitles } from './catalog';

describe('catalog', () => {
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;
  let controller: AbortController;

  const reply = (body: unknown, language?: string) =>
    fetch.mockResolvedValue(
      new Response(JSON.stringify(body), {
        headers: language ? { 'content-language': language } : {},
      }),
    );
  const asked = () => [fetch.mock.calls[0]?.[0], fetch.mock.calls[0]?.[1]?.signal];

  beforeEach(() => {
    fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal('fetch', fetch);
    controller = new AbortController();
  });

  describe('searchTitles', () => {
    beforeEach(() => {
      reply({ items: [{ id: '1', name: 'Dune' }] }, 'es-ES');
    });

    describe('when there are results', () => {
      it('should return them, and the language they are in', async () => {
        expect(await searchTitles({ q: 'dune' })).toEqual({
          data: [{ id: '1', name: 'Dune' }],
          language: 'es-ES',
        });
      });
    });

    describe.each([
      [{ q: 'dune' }, '/v1/search?q=dune'],
      [{ q: 'dune', type: 'book' as const }, '/v1/search?q=dune&type=book'],
      [{ q: 'dune', limit: 1 }, '/v1/search?q=dune&limit=1'],
    ])('when searching with %j', (params, url) => {
      it(`should ask for ${url}, with the signal`, async () => {
        await searchTitles(params, controller.signal);

        expect(asked()).toEqual([url, controller.signal]);
      });
    });
  });

  describe('getTitle', () => {
    beforeEach(() => {
      reply({ id: '1', name: 'Dune' }, 'es-ES');
    });

    describe('when the title exists', () => {
      it('should return it, and the language it is in', async () => {
        expect(await getTitle('1')).toEqual({ data: { id: '1', name: 'Dune' }, language: 'es-ES' });
      });
    });

    describe('when the API says no language', () => {
      beforeEach(() => {
        reply({ id: '1', name: 'Dune' });
      });

      it('should say none', async () => {
        expect((await getTitle('1')).language).toBeNull();
      });
    });

    describe.each([
      ['abc-1', '/v1/titles/abc-1'],
      ['../me', '/v1/titles/..%2Fme'],
      ['a?b#c', '/v1/titles/a%3Fb%23c'],
    ])('when the id is %s', (id, url) => {
      it(`should ask for ${url}, with the signal`, async () => {
        await getTitle(id, controller.signal);

        expect(asked()).toEqual([url, controller.signal]);
      });
    });
  });

  describe('listAdaptations', () => {
    beforeEach(() => {
      reply({ basedOn: [{ id: '2', name: 'Dune' }], adaptations: [] }, 'es-ES');
    });

    describe('when it answers', () => {
      it('should return the lists, and the language they are in', async () => {
        expect(await listAdaptations('1')).toEqual({
          data: { basedOn: [{ id: '2', name: 'Dune' }], adaptations: [] },
          language: 'es-ES',
        });
      });
    });

    describe.each([
      ['abc-1', '/v1/titles/abc-1/adaptations'],
      ['../me', '/v1/titles/..%2Fme/adaptations'],
    ])('when the id is %s', (id, url) => {
      it(`should ask for ${url}, with the signal`, async () => {
        await listAdaptations(id, controller.signal);

        expect(asked()).toEqual([url, controller.signal]);
      });
    });
  });

  describe('getBookSeries', () => {
    beforeEach(() => {
      reply({ name: 'Dune', total: 1, books: [] }, 'es-ES');
    });

    describe('when it answers', () => {
      it('should return the series, and the language its names are in', async () => {
        expect(await getBookSeries('1')).toEqual({
          data: { name: 'Dune', total: 1, books: [] },
          language: 'es-ES',
        });
      });
    });

    describe.each([
      ['abc-1', '/v1/titles/abc-1/series'],
      ['../me', '/v1/titles/..%2Fme/series'],
    ])('when the id is %s', (id, url) => {
      it(`should ask for ${url}, with the signal`, async () => {
        await getBookSeries(id, controller.signal);

        expect(asked()).toEqual([url, controller.signal]);
      });
    });
  });
});
