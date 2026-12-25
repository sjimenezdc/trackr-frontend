import { useEffect, useState } from 'react';
import { getImport } from '../../api/imports';
import type { Import, ImportRow } from '../../api/types';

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
    };

/**
 * The import, read again every 2 s while it is being matched, but not while the page is hidden
 * (then once it is shown again); then all its rows, a page at a time (imports.md D5, D6).
 */
export function useImportReview(importId: string): ImportReview {
  const [state, setState] = useState<ImportReview>({ status: 'loading' });
  const [run, setRun] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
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

  return state;
}
