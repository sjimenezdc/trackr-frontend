import { createRecentSearches, RECENT_KEY, type RecentSearches } from './recentSearches';

describe('recentSearches', () => {
  let store: RecentSearches;

  const stored = () => JSON.parse(localStorage.getItem(RECENT_KEY) ?? 'null') as unknown;
  const storeWith = (value: string | null) => {
    if (value === null) localStorage.removeItem(RECENT_KEY);
    else localStorage.setItem(RECENT_KEY, value);
    store = createRecentSearches(window);
  };

  beforeEach(() => {
    storeWith(null);
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe('get', () => {
    describe('when nothing was searched', () => {
      it('should be empty', () => {
        expect(store.get()).toEqual([]);
      });
    });

    describe('when another visit left some', () => {
      beforeEach(() => {
        storeWith('["dune","alien"]');
      });

      it('should return them', () => {
        expect(store.get()).toEqual(['dune', 'alien']);
      });

      it('should return the same array every time', () => {
        expect(store.get()).toBe(store.get());
      });
    });

    describe.each([
      ['not JSON', '{oops'],
      ['not a list', '{"q":"dune"}'],
      ['a number', '42'],
    ])('when the storage holds %s', (_label, value) => {
      beforeEach(() => {
        storeWith(value);
      });

      it('should be empty', () => {
        expect(store.get()).toEqual([]);
      });
    });

    describe('when the list holds other things', () => {
      beforeEach(() => {
        storeWith('["dune",3,null,"  ",{"a":1},"alien"]');
      });

      it('should keep only the searches', () => {
        expect(store.get()).toEqual(['dune', 'alien']);
      });
    });

    describe('when it holds too many', () => {
      beforeEach(() => {
        storeWith(JSON.stringify(Array.from({ length: 12 }, (_, i) => `s${i}`)));
      });

      it('should return the first 8', () => {
        expect(store.get()).toHaveLength(8);
      });
    });
  });

  describe('add', () => {
    describe('when there are some', () => {
      beforeEach(() => {
        store.add('dune');
        store.add('alien');
      });

      it('should put the new one first', () => {
        store.add('matrix');

        expect(store.get()).toEqual(['matrix', 'alien', 'dune']);
      });

      it('should move a repeated one to the front, as now written', () => {
        store.add('DUNE');

        expect(store.get()).toEqual(['DUNE', 'alien']);
      });

      it('should keep them for the next visit', () => {
        store.add('matrix');

        expect(stored()).toEqual(['matrix', 'alien', 'dune']);
      });

      describe('when someone listens', () => {
        let listener: () => void;

        beforeEach(() => {
          listener = vi.fn();
          store.subscribe(listener);
        });

        it('should tell them', () => {
          store.add('matrix');

          expect(listener).toHaveBeenCalledTimes(1);
        });
      });
    });

    describe('when there are 8', () => {
      beforeEach(() => {
        for (let i = 0; i < 8; i++) store.add(`s${i}`);
      });

      it('should forget the oldest', () => {
        store.add('new');

        expect(store.get()).toEqual(['new', 's7', 's6', 's5', 's4', 's3', 's2', 's1']);
      });
    });

    describe.each(['', '   '])('when the search is "%s"', (search) => {
      it('should not keep it', () => {
        store.add(search);

        expect(store.get()).toEqual([]);
      });
    });

    describe('when the search is long or has spaces around', () => {
      it('should keep it as it would be searched', () => {
        store.add(`  ${'🎬'.repeat(250)}  `);

        expect(store.get()).toEqual(['🎬'.repeat(200)]);
      });
    });

    describe('when the storage is blocked', () => {
      beforeEach(() => {
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
          throw new DOMException('Blocked', 'SecurityError');
        });
      });

      it('should still remember it until the page is closed', () => {
        store.add('dune');

        expect(store.get()).toEqual(['dune']);
      });
    });
  });

  describe('clear', () => {
    describe('when there are some', () => {
      beforeEach(() => {
        store.add('dune');
      });

      it('should forget them, here and in the storage', () => {
        store.clear();

        expect(store.get()).toEqual([]);
        expect(localStorage.getItem(RECENT_KEY)).toBeNull();
      });
    });
  });

  describe('subscribe', () => {
    let listener: () => void;

    beforeEach(() => {
      listener = vi.fn();
      store.subscribe(listener);
    });

    describe('when another tab changes them', () => {
      beforeEach(() => {
        localStorage.setItem(RECENT_KEY, '["from the other tab"]');
      });

      it('should follow', () => {
        window.dispatchEvent(new StorageEvent('storage', { key: RECENT_KEY }));

        expect(store.get()).toEqual(['from the other tab']);
        expect(listener).toHaveBeenCalledTimes(1);
      });
    });

    describe('when another key changes', () => {
      it('should not tell', () => {
        window.dispatchEvent(new StorageEvent('storage', { key: 'trackr-theme' }));

        expect(listener).not.toHaveBeenCalled();
      });
    });

    describe('when the storage is cleared elsewhere', () => {
      beforeEach(() => {
        store.add('dune');
        localStorage.clear();
      });

      it('should be empty', () => {
        window.dispatchEvent(new StorageEvent('storage', { key: null }));

        expect(store.get()).toEqual([]);
      });
    });

    describe('when the listener was removed', () => {
      beforeEach(() => {
        const other = vi.fn();
        const unsubscribe = store.subscribe(other);
        unsubscribe();
        listener = other;
      });

      it('should not tell it', () => {
        store.add('dune');

        expect(listener).not.toHaveBeenCalled();
      });
    });
  });
});
