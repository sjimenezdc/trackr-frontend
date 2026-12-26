import { ApiError } from './client';
import {
  createList,
  deleteList,
  getMyList,
  getSharedList,
  listMyLists,
  removeListItem,
  setListItem,
  updateList,
} from './lists';

describe('lists', () => {
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;

  const asked = () => {
    const [url, init] = fetch.mock.calls[0] ?? [];
    return {
      url,
      method: init?.method ?? 'GET',
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body,
    };
  };
  const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
    fetch.mockResolvedValue(
      status === 204
        ? new Response(null, { status })
        : new Response(JSON.stringify(body), {
            status,
            headers: { 'content-type': 'application/json', ...headers },
          }),
    );

  beforeEach(() => {
    fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal('fetch', fetch);
  });

  describe('listMyLists', () => {
    describe('when a later page is asked for', () => {
      beforeEach(() => {
        reply(200, { items: [{ id: '1' }], nextCursor: null }, { 'content-language': 'es-ES' });
      });

      it('should ask with the cursor and return the page in its language', async () => {
        expect([await listMyLists({ cursor: 'abc', limit: 10 }), asked().url]).toEqual([
          { data: { items: [{ id: '1' }], nextCursor: null }, language: 'es-ES' },
          '/v1/me/lists?cursor=abc&limit=10',
        ]);
      });
    });

    describe('when asked about a title', () => {
      beforeEach(async () => {
        reply(200, { items: [], nextCursor: null });
        await listMyLists({ titleId: 't1' });
      });

      it('should send its id', () => {
        expect(asked().url).toBe('/v1/me/lists?titleId=t1');
      });
    });
  });

  describe('createList', () => {
    describe('when a list is made', () => {
      beforeEach(async () => {
        reply(201, { id: '1', name: 'Best of 2025' });
        await createList({ name: 'Best of 2025', ranked: true });
      });

      it('should post the list', () => {
        expect(asked()).toEqual({
          url: '/v1/me/lists',
          method: 'POST',
          body: { name: 'Best of 2025', ranked: true },
        });
      });
    });

    describe('when the name is refused', () => {
      beforeEach(() => {
        reply(422, { type: 'about:blank', title: 'Blank name', status: 422 });
      });

      it('should throw ApiError with the status', async () => {
        await expect(createList({ name: ' ', ranked: false })).rejects.toEqual(
          expect.objectContaining({ status: 422 }),
        );
      });
    });
  });

  describe('getMyList', () => {
    describe('when the list is the user’s', () => {
      beforeEach(() => {
        reply(200, { id: 'a/b' }, { 'content-language': 'en-US' });
      });

      it('should ask for it by its id, escaped', async () => {
        expect([await getMyList('a/b'), asked().url]).toEqual([
          { data: { id: 'a/b' }, language: 'en-US' },
          '/v1/me/lists/a%2Fb',
        ]);
      });
    });

    describe('when it is not', () => {
      beforeEach(() => {
        reply(404, { type: 'about:blank', title: 'Not found', status: 404 });
      });

      it('should throw ApiError', async () => {
        await expect(getMyList('1')).rejects.toBeInstanceOf(ApiError);
      });
    });
  });

  describe('updateList', () => {
    describe('when the cover changes', () => {
      beforeEach(async () => {
        reply(200, { id: '1' });
        await updateList('1', { coverTitleId: null });
      });

      it('should patch only that', () => {
        expect(asked()).toEqual({
          url: '/v1/me/lists/1',
          method: 'PATCH',
          body: { coverTitleId: null },
        });
      });
    });
  });

  describe('deleteList', () => {
    describe('when the list is deleted', () => {
      beforeEach(async () => {
        reply(204, null);
        await deleteList('1');
      });

      it('should delete it', () => {
        expect([asked().url, asked().method]).toEqual(['/v1/me/lists/1', 'DELETE']);
      });
    });
  });

  describe('setListItem', () => {
    describe('when a title is put first with a note', () => {
      beforeEach(async () => {
        reply(200, { position: 1 });
        await setListItem('l1', 't/1', { position: 1, note: 'The sandworm scene.' });
      });

      it('should put it to the title in the list, escaped', () => {
        expect(asked()).toEqual({
          url: '/v1/me/lists/l1/items/t%2F1',
          method: 'PUT',
          body: { position: 1, note: 'The sandworm scene.' },
        });
      });
    });

    describe('when the list is full', () => {
      beforeEach(() => {
        reply(422, { type: 'about:blank', title: 'Full', status: 422 });
      });

      it('should throw ApiError with the status', async () => {
        await expect(setListItem('l1', 't1', {})).rejects.toEqual(
          expect.objectContaining({ status: 422 }),
        );
      });
    });
  });

  describe('removeListItem', () => {
    describe('when a title is removed', () => {
      beforeEach(async () => {
        reply(204, null);
        await removeListItem('l1', 't1');
      });

      it('should delete it from the list', () => {
        expect([asked().url, asked().method]).toEqual(['/v1/me/lists/l1/items/t1', 'DELETE']);
      });
    });
  });

  describe('getSharedList', () => {
    describe('when the link works', () => {
      beforeEach(() => {
        reply(200, { name: 'Best of 2025' }, { 'content-language': 'es-ES' });
      });

      it('should ask for it by its token and return it in its language', async () => {
        expect([await getSharedList('q3Vb0nW1x9yTz8LmRk2PfA'), asked().url]).toEqual([
          { data: { name: 'Best of 2025' }, language: 'es-ES' },
          '/v1/shared-lists/q3Vb0nW1x9yTz8LmRk2PfA',
        ]);
      });
    });

    describe('when it doesn’t', () => {
      beforeEach(() => {
        reply(404, { type: 'about:blank', title: 'Not found', status: 404 });
      });

      it('should throw ApiError with the status', async () => {
        await expect(getSharedList('gone')).rejects.toEqual(
          expect.objectContaining({ status: 404 }),
        );
      });
    });
  });
});
