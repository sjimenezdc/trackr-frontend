import { getTitle, searchTitles } from './catalog';

describe('catalog', () => {
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;
  let controller: AbortController;

  const reply = (body: unknown) => fetch.mockResolvedValue(new Response(JSON.stringify(body)));
  const asked = () => [fetch.mock.calls[0]?.[0], fetch.mock.calls[0]?.[1]?.signal];

  beforeEach(() => {
    fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal('fetch', fetch);
    controller = new AbortController();
  });

  describe('searchTitles', () => {
    beforeEach(() => {
      reply({ items: [{ id: '1', name: 'Dune' }] });
    });

    describe('when there are results', () => {
      it('should return them', async () => {
        expect(await searchTitles({ q: 'dune' })).toEqual([{ id: '1', name: 'Dune' }]);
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
      reply({ id: '1', name: 'Dune' });
    });

    describe('when the title exists', () => {
      it('should return it', async () => {
        expect(await getTitle('1')).toEqual({ id: '1', name: 'Dune' });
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
});
