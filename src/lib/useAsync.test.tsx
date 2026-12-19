import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { createCache, type Cache } from './cache';

import { useAsync, type Async } from './useAsync';

interface Call {
  key: string | null;
  signal: AbortSignal;
  resolve(data: string): Promise<void>;
  reject(error: unknown): Promise<void>;
}

interface Props {
  searched: string | null;
}

describe('useAsync', () => {
  let cache: Cache<string> | undefined;
  let calls: Call[];
  let seen: { key: string | null; status: string; data: string | null }[];
  let hook: ReturnType<typeof renderHook<Async<string>, Props>>;

  const mount = (searched: string | null, options?: { wrapper: typeof StrictMode }) => {
    hook = renderHook<Async<string>, Props>(
      (props) => {
        const state = useAsync(
          props.searched,
          (signal) =>
            new Promise<string>((resolve, reject) => {
              calls.push({
                key: props.searched,
                signal,
                resolve: (data) => act(async () => resolve(data)),
                reject: (error) => act(async () => reject(error)),
              });
            }),
          cache,
        );
        seen.push({
          key: props.searched,
          status: state.status,
          data: state.status === 'success' ? state.data : null,
        });
        return state;
      },
      { initialProps: { searched }, ...options },
    );
  };
  const search = (searched: string | null) => hook.rerender({ searched });
  const retry = () => act(() => hook.result.current.retry());
  const refresh = () => act(() => hook.result.current.refresh());
  const call = (index: number): Call => {
    const found = calls[index];
    if (!found) throw new Error(`There was no load ${index}`);
    return found;
  };
  const state = () => {
    const rest: Partial<Async<string>> = { ...hook.result.current };
    delete rest.retry;
    delete rest.refresh;
    return rest;
  };
  const keys = () => calls.map(({ key }) => key);
  const error = new Error('boom');

  beforeEach(() => {
    cache = undefined;
    calls = [];
    seen = [];
  });

  describe('render', () => {
    describe('when there is no key', () => {
      beforeEach(() => {
        mount(null);
      });

      it('should be idle', () => {
        expect(state()).toEqual({ status: 'idle' });
      });

      it('should load nothing', () => {
        expect(calls).toEqual([]);
      });

      it('should load nothing on retry either', () => {
        retry();
        expect(calls).toEqual([]);
      });

      it('should load once there is a key', () => {
        search('dune');
        expect(keys()).toEqual(['dune']);
      });
    });

    describe('when the key is an empty text', () => {
      it('should load it', () => {
        mount('');
        expect(keys()).toEqual(['']);
      });
    });

    describe('when there is a key', () => {
      let firstRetry: () => void;

      beforeEach(() => {
        mount('dune');
        firstRetry = hook.result.current.retry;
      });

      it('should be loading', () => {
        expect(state()).toEqual({ status: 'loading' });
      });

      it('should have loading as its very first state', () => {
        expect(seen[0]?.status).toBe('loading');
      });

      it('should return the data when it arrives', async () => {
        await call(0).resolve('Dune');
        expect(state()).toEqual({ status: 'success', data: 'Dune' });
      });

      it('should return the error when it fails', async () => {
        await call(0).reject(error);
        expect(state()).toEqual({ status: 'error', error });
      });

      it('should not load again when it renders with the same key', () => {
        search('dune');
        expect(keys()).toEqual(['dune']);
      });

      it('should keep the same retry function', () => {
        search('dune');
        expect(hook.result.current.retry).toBe(firstRetry);
      });

      it('should not stop a load that is still wanted', () => {
        search('dune');
        expect(call(0).signal.aborted).toBe(false);
      });
    });

    describe('when the loader throws before it returns a promise', () => {
      let result: { current: Async<never> };

      beforeEach(() => {
        ({ result } = renderHook(() =>
          useAsync<never>('dune', () => {
            throw error;
          }),
        ));
      });

      it('should return the error', async () => {
        await act(async () => {});
        expect(result.current).toMatchObject({ status: 'error', error });
      });
    });

    describe('when the key changes after the data arrived', () => {
      beforeEach(async () => {
        mount('dune');
        await call(0).resolve('Dune');
        seen = [];
        search('alien');
      });

      it('should be loading', () => {
        expect(state()).toEqual({ status: 'loading' });
      });

      it('should never return the data of the old key', () => {
        expect(seen.filter(({ data }) => data !== null)).toHaveLength(0);
      });

      it('should load the new key', () => {
        expect(keys()).toEqual(['dune', 'alien']);
      });

      it('should return the new data when it arrives', async () => {
        await call(1).resolve('Alien');
        expect(state()).toEqual({ status: 'success', data: 'Alien' });
      });
    });

    describe('when the key changes while loading', () => {
      beforeEach(() => {
        mount('dune');
        search('alien');
      });

      it('should stop the old load', () => {
        expect(call(0).signal.aborted).toBe(true);
      });

      it('should not stop the new load', () => {
        expect(call(1).signal.aborted).toBe(false);
      });

      it('should ignore a late reply that comes before the new one', async () => {
        await call(0).resolve('Dune');
        expect(state()).toEqual({ status: 'loading' });
      });

      describe('when the new reply has arrived', () => {
        beforeEach(async () => {
          await call(1).resolve('Alien');
        });

        it('should ignore a late reply', async () => {
          await call(0).resolve('Dune');
          expect(state()).toEqual({ status: 'success', data: 'Alien' });
        });

        it('should ignore a late failure', async () => {
          await call(0).reject(new DOMException('Stopped', 'AbortError'));
          expect(state()).toEqual({ status: 'success', data: 'Alien' });
        });
      });
    });

    describe('when the key goes away while loading', () => {
      beforeEach(() => {
        mount('dune');
        search(null);
      });

      it('should be idle', () => {
        expect(state()).toEqual({ status: 'idle' });
      });

      it('should never be anything but idle without a key', () => {
        const statuses = seen.filter(({ key }) => key === null).map(({ status }) => status);
        expect(new Set(statuses)).toEqual(new Set(['idle']));
      });

      it('should stop the load', () => {
        expect(call(0).signal.aborted).toBe(true);
      });
    });

    describe('when a key comes back', () => {
      beforeEach(async () => {
        mount('dune');
        await call(0).resolve('Dune');
        search('alien');
        search('dune');
      });

      it('should load it again', () => {
        expect(keys()).toEqual(['dune', 'alien', 'dune']);
      });

      it('should not return the data of the first time', () => {
        expect(state()).toEqual({ status: 'loading' });
      });
    });

    describe('when it is retried after a failure', () => {
      beforeEach(async () => {
        mount('dune');
        await call(0).reject(new Error('boom'));
        retry();
      });

      it('should be loading', () => {
        expect(state()).toEqual({ status: 'loading' });
      });

      it('should load the same key again', () => {
        expect(keys()).toEqual(['dune', 'dune']);
      });

      it('should return the data when it arrives', async () => {
        await call(1).resolve('Dune');
        expect(state()).toEqual({ status: 'success', data: 'Dune' });
      });

      it('should return the error if it fails again', async () => {
        await call(1).reject(error);
        expect(state()).toEqual({ status: 'error', error });
      });
    });

    describe('when it is refreshed after the data arrived', () => {
      beforeEach(async () => {
        mount('dune');
        await call(0).resolve('Dune');
        refresh();
      });

      it('should still return the data, and load it again', () => {
        expect(state()).toEqual({ status: 'success', data: 'Dune' });
        expect(keys()).toEqual(['dune', 'dune']);
      });

      it('should return the new data when it arrives', async () => {
        await call(1).resolve('Dune: Part Two');
        expect(state()).toEqual({ status: 'success', data: 'Dune: Part Two' });
      });

      it('should keep the data if the new load fails', async () => {
        await call(1).reject(error);
        expect(state()).toEqual({ status: 'success', data: 'Dune' });
      });

      it('should never have gone back to loading', () => {
        expect(seen.slice(1).map(({ status }) => status)).not.toContain('loading');
      });
    });

    describe('when it is refreshed before anything arrived', () => {
      beforeEach(() => {
        mount('dune');
        refresh();
      });

      it('should load again, as retry does', () => {
        expect(state()).toEqual({ status: 'loading' });
        expect(call(0).signal.aborted).toBe(true);
      });
    });

    describe('when the key changes after a refresh', () => {
      beforeEach(async () => {
        mount('dune');
        await call(0).resolve('Dune');
        refresh();
        search('arrival');
      });

      it("should not return the first key's data", () => {
        expect(state()).toEqual({ status: 'loading' });
      });
    });

    describe('when it is retried while loading', () => {
      beforeEach(() => {
        mount('dune');
        retry();
      });

      it('should stop the first load', () => {
        expect(call(0).signal.aborted).toBe(true);
      });

      it('should ignore a late reply of the first load', async () => {
        await call(0).resolve('Old');
        expect(state()).toEqual({ status: 'loading' });
      });
    });

    describe('when the component goes away', () => {
      beforeEach(() => {
        mount('dune');
      });

      it('should stop the load', () => {
        hook.unmount();
        expect(call(0).signal.aborted).toBe(true);
      });
    });

    describe('when there is a cache', () => {
      beforeEach(() => {
        cache = createCache({ max: 10, maxAgeMs: 60_000 });
      });

      describe('when it knows the key', () => {
        beforeEach(() => {
          cache?.set('dune', 'Known');
          mount('dune');
        });

        it('should return the data from the first render on', () => {
          expect(seen[0]).toEqual({ key: 'dune', status: 'success', data: 'Known' });
        });

        it('should not load it', () => {
          expect(calls).toEqual([]);
        });

        it('should load it on retry', () => {
          retry();

          expect(keys()).toEqual(['dune']);
          expect(state()).toEqual({ status: 'loading' });
        });

        it('should never return its data for another key', () => {
          search('alien');

          expect(seen.filter(({ key, data }) => key === 'alien' && data !== null)).toEqual([]);
        });

        it('should be idle without a key', () => {
          search(null);

          expect(state()).toEqual({ status: 'idle' });
        });
      });

      describe('when the key changes to one that it knows', () => {
        beforeEach(() => {
          cache?.set('dune', 'Known');
          mount('alien');
          search('dune');
        });

        it('should return its data', () => {
          expect(state()).toEqual({ status: 'success', data: 'Known' });
        });

        it('should stop the load before it', () => {
          expect(call(0).signal.aborted).toBe(true);
        });
      });

      describe('when it does not know the key', () => {
        beforeEach(() => {
          mount('dune');
        });

        it('should remember the data that arrives', async () => {
          await call(0).resolve('Dune');

          expect(cache?.get('dune')).toEqual({ data: 'Dune' });
        });

        it('should not remember a failure', async () => {
          await call(0).reject(new Error('boom'));

          expect(cache?.get('dune')).toBeUndefined();
        });
      });

      describe('when the data arrives after the key changed', () => {
        beforeEach(() => {
          mount('dune');
          search('alien');
        });

        it('should not remember it', async () => {
          await call(0).resolve('Dune');

          expect(cache?.get('dune')).toBeUndefined();
          expect(cache?.get('alien')).toBeUndefined();
        });
      });
    });

    describe('when React runs effects twice (development)', () => {
      beforeEach(() => {
        mount('dune', { wrapper: StrictMode });
      });

      it('should leave one load running', () => {
        expect(calls.filter(({ signal }) => !signal.aborted)).toHaveLength(1);
      });

      it('should return its data', async () => {
        await call(calls.length - 1).resolve('Dune');
        expect(state()).toEqual({ status: 'success', data: 'Dune' });
      });
    });
  });
});
