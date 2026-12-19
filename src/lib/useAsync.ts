import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import type { Cache } from './cache';

export type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: unknown };

export type Async<T> = AsyncState<T> & {
  retry: () => void;
  /**
   * Loads again, still giving what was loaded until the new data comes; if that load fails, what
   * was loaded stays. With nothing loaded yet, the same as `retry`.
   */
  refresh: () => void;
};

/** One go at loading. Compared by identity: the same key can be loaded more than once. */
interface Run<T> {
  key: string | null;
  /** What was remembered of it, which makes loading unnecessary. */
  known?: { data: T };
  /** What was loaded before a refresh: given until this run settles, and if it fails. */
  previous?: { data: T };
}

/**
 * Loads something when `key` changes, and stops the load before it. The key must contain
 * everything `load` depends on; null means there is nothing to load.
 *
 * With a cache, what it remembers is returned from the first render on, and isn't loaded.
 * `retry` always loads; `refresh` too, without going back to loading.
 *
 * Only the latest run counts, so data of an earlier key is never returned, not even for one render.
 */
export function useAsync<T>(
  key: string | null,
  load: (signal: AbortSignal) => Promise<T>,
  cache?: Cache<T>,
): Async<T> {
  const newRun = (): Run<T> => ({ key, known: key === null ? undefined : cache?.get(key) });
  const [run, setRun] = useState(newRun);
  const [settled, setSettled] = useState<{ run: Run<T>; state: AsyncState<T> } | null>(null);

  // During the render and not in an effect, which would first show the old state.
  if (run.key !== key) setRun(newRun());

  // Callers write `load` inline, so it's a new function on every render: it can't start a load.
  const start = useEffectEvent(async (signal: AbortSignal) => {
    const data = await load(signal);
    if (key !== null && !signal.aborted) cache?.set(key, data);
    return data;
  });

  useEffect(() => {
    if (run.key === null || run.known) return;
    const controller = new AbortController();
    const settle = (state: AsyncState<T>): void => {
      if (!controller.signal.aborted) setSettled({ run, state });
    };

    start(controller.signal).then(
      (data) => settle({ status: 'success', data }),
      (error: unknown) => settle({ status: 'error', error }),
    );
    return () => controller.abort();
  }, [run]);

  const retry = useCallback(() => setRun(({ key }) => ({ key })), []);

  // `run` is still the old one in the render where the key changes: the caller sees that render too.
  const state = ((): AsyncState<T> => {
    if (key === null) return { status: 'idle' };
    if (run.key !== key) return { status: 'loading' };
    if (run.known) return { status: 'success', data: run.known.data };
    if (settled?.run === run && (settled.state.status === 'success' || !run.previous)) {
      return settled.state;
    }
    if (run.previous) return { status: 'success', data: run.previous.data };
    return { status: 'loading' };
  })();
  const refresh = () =>
    setRun({ key, ...(state.status === 'success' && { previous: { data: state.data } }) });
  return { ...state, retry, refresh };
}

/** The same state, with its data changed by `pick`: e.g. an answer without its language. */
export function mapAsync<T, U>(state: Async<T>, pick: (data: T) => U): Async<U> {
  return state.status === 'success' ? { ...state, data: pick(state.data) } : state;
}

/** The language of what loaded (`Content-Language`), or null if nothing has, or it didn't say. */
export function languageOf(state: Async<{ language: string | null }>): string | null {
  return state.status === 'success' ? state.data.language : null;
}
