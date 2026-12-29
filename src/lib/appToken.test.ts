import { createTokenStore, type KeyValueStorage, type TokenStore } from './appToken';

describe('appToken', () => {
  let saved: Map<string, string>;
  let load: ReturnType<typeof vi.fn<() => Promise<KeyValueStorage>>>;
  let tokens: TokenStore;

  beforeEach(() => {
    saved = new Map();
    const storage: KeyValueStorage = {
      get: async ({ key }) => ({ value: saved.get(key) ?? null }),
      set: async ({ key, value }) => void saved.set(key, value),
      remove: async ({ key }) => void saved.delete(key),
    };
    load = vi.fn(async () => storage);
    tokens = createTokenStore(load);
  });

  describe('createTokenStore', () => {
    describe('when nothing has used it yet', () => {
      it('should not load the storage', () => {
        expect(load).not.toHaveBeenCalled();
      });
    });
  });

  describe('load', () => {
    describe('when nothing is saved', () => {
      it('should return null', async () => {
        expect(await tokens.load()).toBeNull();
      });
    });

    describe('when a token was saved', () => {
      beforeEach(async () => {
        await tokens.save('session-secret');
      });

      it('should return it', async () => {
        expect(await tokens.load()).toBe('session-secret');
      });
    });

    describe('when an empty token was saved', () => {
      beforeEach(() => {
        saved.set('trackr.sessionToken', '');
      });

      it('should return null', async () => {
        expect(await tokens.load()).toBeNull();
      });
    });
  });

  describe('save', () => {
    describe('when it is used several times', () => {
      beforeEach(async () => {
        await tokens.save('first');
        await tokens.load();
      });

      it('should load the storage once, and keep the last token', async () => {
        await tokens.save('second');

        expect(load).toHaveBeenCalledTimes(1);
        expect([...saved]).toEqual([['trackr.sessionToken', 'second']]);
      });
    });
  });

  describe('remove', () => {
    describe('when a token was saved', () => {
      beforeEach(async () => {
        await tokens.save('session-secret');
      });

      it('should delete it', async () => {
        await tokens.remove();

        expect(saved.size).toBe(0);
      });
    });
  });
});
