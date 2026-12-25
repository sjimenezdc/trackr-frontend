import { getTitleVideos } from './videos';

describe('videos', () => {
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;
  let controller: AbortController;

  const asked = () => [fetch.mock.calls[0]?.[0], fetch.mock.calls[0]?.[1]?.signal];

  beforeEach(() => {
    fetch = vi.fn<typeof globalThis.fetch>();
    fetch.mockResolvedValue(new Response(JSON.stringify({ videos: [], fetchedAt: null })));
    vi.stubGlobal('fetch', fetch);
    controller = new AbortController();
  });

  describe('getTitleVideos', () => {
    describe('when it answers', () => {
      it('should return the answer', async () => {
        expect(await getTitleVideos('1')).toEqual({ videos: [], fetchedAt: null });
      });
    });

    describe.each([
      ['abc-1', '/v1/titles/abc-1/videos'],
      ['../me', '/v1/titles/..%2Fme/videos'],
    ])('when the id is %s', (id, url) => {
      it(`should ask for ${url}, with the signal`, async () => {
        await getTitleVideos(id, controller.signal);

        expect(asked()).toEqual([url, controller.signal]);
      });
    });
  });
});
