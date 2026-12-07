import { listContinue } from './progress';

describe('progress', () => {
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;

  beforeEach(() => {
    fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal('fetch', fetch);
  });

  describe('listContinue', () => {
    describe('when the API lists series and books', () => {
      beforeEach(() => {
        fetch.mockResolvedValue(
          new Response(
            JSON.stringify({
              items: [
                { kind: 'pages', title: { id: 'book' }, currentPage: 120, pageTotal: null },
                { kind: 'episodes', title: { id: 'series' }, watchedCount: 1, airedCount: 2 },
              ],
            }),
          ),
        );
      });

      it('should return the series only, until Continue has cards for books', async () => {
        const items = await listContinue();

        expect(items.map(({ title }) => title.id)).toEqual(['series']);
      });
    });
  });
});
