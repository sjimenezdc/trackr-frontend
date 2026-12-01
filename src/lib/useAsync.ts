import { useCallback, useEffect, useEffectEvent, useState } from 'react';

export type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: unknown };

export type Async<T> = AsyncState<T> & { retry: () => void };

/** One go at loading. Compared by identity: the same key can be loaded more than once. */
interface Run {
  key: string | null;
}

/**
 * Loads something when `key` changes, and stops the load before it. The key must contain
 * everything `load` depends on; null means there is nothing to load.
 *
 * Only the latest run counts, so data of an earlier key is never returned, not even for one render.
 */
export function useAsync<T>(
  key: string | null,
  load: (signal: AbortSignal) => Promise<T>,
): Async<T> {
  const [run, setRun] = useState<Run>({ key });
  const [settled, setSettled] = useState<{ run: Run; state: AsyncState<T> } | null>(null);

  // During the render and not in an effect, which would first show the old state.
  if (run.key !== key) setRun({ key });

  // Callers write `load` inline, so it's a new function on every render: it can't start a load.
  const start = useEffectEvent(async (signal: AbortSignal) => load(signal));

  useEffect(() => {
    if (run.key === null) return;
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
  if (key === null) return { status: 'idle', retry };
  if (run.key === key && settled?.run === run) return { ...settled.state, retry };
  return { status: 'loading', retry };
}
