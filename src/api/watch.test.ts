import { getWatchOptions } from './watch';

describe('watch', () => {
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;
  let controller: AbortController;

  const asked = () => [fetch.mock.calls[0]?.[0], fetch.mock.calls[0]?.[1]?.signal];

  beforeEach(() => {
    fetch = vi.fn<typeof globalThis.fetch>();
    fetch.mockResolvedValue(new Response(JSON.stringify({ country: 'ES', subscription: [] })));
    vi.stubGlobal('fetch', fetch);
    controller = new AbortController();
  });

  describe('getWatchOptions', () => {
    describe('when it answers', () => {
      it('should return the answer', async () => {
        expect(await getWatchOptions('1', 'ES')).toEqual({ country: 'ES', subscription: [] });
      });
    });

    describe.each([
      ['abc-1', 'ES', '/v1/titles/abc-1/watch?country=ES'],
      ['../me', 'US', '/v1/titles/..%2Fme/watch?country=US'],
    ])('when the id is %s and the country %s', (id, country, url) => {
      it(`should ask for ${url}, with the signal`, async () => {
        await getWatchOptions(id, country, controller.signal);

        expect(asked()).toEqual([url, controller.signal]);
      });
    });
  });
});
