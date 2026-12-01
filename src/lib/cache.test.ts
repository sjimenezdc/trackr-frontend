import { createCache, type Cache } from './cache';

describe('cache', () => {
  let cache: Cache<string | null>;

  beforeEach(() => {
    vi.useFakeTimers();
    cache = createCache({ max: 2, maxAgeMs: 1000 });
    cache.set('a', 'A');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('get', () => {
    describe('when the key was never set', () => {
      it('should return nothing', () => {
        expect(cache.get('b')).toBeUndefined();
      });
    });

    describe('when the key was set', () => {
      it('should return its data', () => {
        expect(cache.get('a')).toEqual({ data: 'A' });
      });
    });

    describe('when the data is empty', () => {
      beforeEach(() => {
        cache.set('a', null);
      });

      it('should still return it', () => {
        expect(cache.get('a')).toEqual({ data: null });
      });
    });

    describe('when it is about to be too old', () => {
      beforeEach(() => {
        vi.advanceTimersByTime(999);
      });

      it('should return its data', () => {
        expect(cache.get('a')).toEqual({ data: 'A' });
      });
    });

    describe('when it is too old', () => {
      beforeEach(() => {
        vi.advanceTimersByTime(1000);
      });

      it('should return nothing', () => {
        expect(cache.get('a')).toBeUndefined();
      });
    });
  });

  describe('set', () => {
    describe('when there are too many', () => {
      beforeEach(() => {
        cache.set('b', 'B');
        cache.set('c', 'C');
      });

      it('should forget only the oldest', () => {
        expect(['a', 'b', 'c'].map((key) => cache.get(key)?.data)).toEqual([undefined, 'B', 'C']);
      });
    });

    describe('when an old one is set again', () => {
      beforeEach(() => {
        cache.set('b', 'B');
        cache.set('a', 'A2');
        cache.set('c', 'C');
      });

      it('should count as new', () => {
        expect(['a', 'b', 'c'].map((key) => cache.get(key)?.data)).toEqual(['A2', undefined, 'C']);
      });
    });
  });

  describe('clear', () => {
    describe('when there is something', () => {
      it('should forget it', () => {
        cache.clear();

        expect(cache.get('a')).toBeUndefined();
      });
    });
  });
});
