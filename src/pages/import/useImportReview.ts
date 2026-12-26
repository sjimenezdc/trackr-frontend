import { useCallback, useEffect, useRef, useState } from 'react';
import { getImport } from '../../api/imports';
import type { Import, ImportDetail, ImportRow } from '../../api/types';

/** How often a `matching` import is read again (imports.md D5). */
export const POLL_MS = 2000;
/** Rows per request, the API's most. */
export const ROWS_PER_PAGE = 200;

export type ImportReview =
  | { status: 'loading' }
  | { status: 'error'; error: unknown; retry: () => void }
  | {
      status: 'ready';
      import: Import;
      /** All rows loaded so far, in file order; empty while matching. */
      rows: ImportRow[];
      /** True until every row is loaded. */
      loadingRows: boolean;
      /** Why the rest of the rows couldn't be loaded, if so. */
      rowsError: unknown;
      retryRows: () => void;
      /**
       * Reads every row again, keeping these on screen until all the new ones are in: after a
       * change to many rows at once. Rejects if they couldn't be read.
       */
      reload: () => Promise<void>;
    };

/** The state without `reload`, which is added as it is returned. */
type Loaded =
  | Exclude<ImportReview, { status: 'ready' }>
  | Omit<Extract<ImportReview, { status: 'ready' }>, 'reload'>;

/**
 * The import, read again every 2 s while it is being matched, but not while the page is hidden
 * (then once it is shown again); then all its rows, a page at a time (imports.md D5, D6).
 */
export function useImportReview(importId: string): ImportReview {
  const [state, setState] = useState<Loaded>({ status: 'loading' });
  const [run, setRun] = useState(0);
  // The running effect's, to stop a reload when the page is left.
  const signalRef = useRef<AbortSignal | null>(null);

  const reload = useCallback(async () => {
    const signal = signalRef.current ?? undefined;
    let next: string | null = null;
    let all: ImportRow[] = [];
    let found: Import | null = null;
    do {
      const page: ImportDetail = await getImport(importId, {
        limit: ROWS_PER_PAGE,
        ...(next === null ? {} : { cursor: next }),
        signal,
      });
      all = [...all, ...page.rows];
      found = page.import;
      next = page.nextCursor;
    } while (next !== null);
    if (signal?.aborted || !found) return;
    const loaded = all;
    const shown = found;
    setState((before) =>
      before.status === 'ready'
        ? { ...before, import: shown, rows: loaded, loadingRows: false, rowsError: null }
        : before,
    );
  }, [importId]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    signalRef.current = signal;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const retry = () => setRun((value) => value + 1);

    const loadRows = async (found: Import, rows: ImportRow[], cursor: string | null) => {
      let next = cursor;
      let all = rows;
      try {
        do {
          const page = await getImport(importId, {
            limit: ROWS_PER_PAGE,
            ...(next === null ? {} : { cursor: next }),
            signal,
          });
          all = [...all, ...page.rows];
          next = page.nextCursor;
          const loaded = all;
          const pending = next;
          setState({
            status: 'ready',
            import: page.import,
            rows: loaded,
            loadingRows: pending !== null,
            rowsError: null,
            retryRows: () => void loadRows(page.import, loaded, pending),
          });
        } while (next !== null);
      } catch (error) {
        if (signal.aborted) return;
        const loaded = all;
        const pending = next;
        setState({
          status: 'ready',
          import: found,
          rows: loaded,
          loadingRows: false,
          rowsError: error,
          retryRows: () => void loadRows(found, loaded, pending),
        });
      }
    };

    // True while the import is being matched: only then is there anything to read again.
    let matching = true;

    const read = async () => {
      timer = undefined;
      try {
        const page = await getImport(importId, { limit: 1, signal });
        if (page.import.status !== 'matching') {
          matching = false;
          await loadRows(page.import, [], null);
          return;
        }
        setState({
          status: 'ready',
          import: page.import,
          rows: [],
          loadingRows: false,
          rowsError: null,
          retryRows: () => {},
        });
        if (document.visibilityState === 'visible') timer = setTimeout(() => void read(), POLL_MS);
      } catch (error) {
        if (!signal.aborted) setState({ status: 'error', error, retry });
      }
    };

    // Hidden: stop. Shown again: read now, then every 2 s again.
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        clearTimeout(timer);
        timer = undefined;
      } else if (matching && timer === undefined) {
        void read();
      }
    };

    void read();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [importId, run]);

  return state.status === 'ready' ? { ...state, reload } : state;
}
