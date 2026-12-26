import { act, renderHook } from '@testing-library/react';
import { getImport } from '../../api/imports';
import type { Import, ImportDetail, ImportRow } from '../../api/types';
import { POLL_MS, ROWS_PER_PAGE, useImportReview, type ImportReview } from './useImportReview';

vi.mock('../../api/imports');

const anImport = (status: Import['status']): Import => ({
  id: 'i1',
  source: 'goodreads',
  status,
  rowCount: 3,
  counts: { pending: status === 'matching' ? 3 : 0, sure: 0, doubtful: 0, notFound: 0, skipped: 0 },
  problems: [],
  createdAt: '2026-12-25T10:00:00Z',
  finishedAt: null,
});
const aRow = (position: number) => ({ position }) as ImportRow;
const page = (status: Import['status'], rows: ImportRow[] = [], nextCursor: string | null = null) =>
  ({ import: anImport(status), rows, nextCursor }) as ImportDetail;

describe('useImportReview', () => {
  let visibility: DocumentVisibilityState;
  let result: { current: ImportReview };

  const setVisibility = (state: DocumentVisibilityState) => {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  /** Lets the timers and the answers run. */
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const reads = () => vi.mocked(getImport).mock.calls.length;

  beforeEach(() => {
    vi.useFakeTimers();
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
    vi.mocked(getImport).mockResolvedValue(page('matching'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.mocked(getImport).mockReset();
  });

  describe('useImportReview', () => {
    describe('when the import is being matched', () => {
      beforeEach(async () => {
        ({ result } = renderHook(() => useImportReview('i1')));
        await wait(POLL_MS * 3 - 1);
      });

      it('should read it every 2 s, with no rows', () => {
        expect([reads(), result.current.status === 'ready' && result.current.rows]).toEqual([
          3,
          [],
        ]);
      });
    });

    describe('when the page is hidden while it is matched', () => {
      beforeEach(async () => {
        renderHook(() => useImportReview('i1'));
        await wait(0);
        setVisibility('hidden');
        await wait(POLL_MS * 5);
      });

      it('should stop reading it', () => {
        expect(reads()).toBe(1);
      });
    });

    describe('when the page is opened hidden, as in a tab behind', () => {
      beforeEach(async () => {
        visibility = 'hidden';
        renderHook(() => useImportReview('i1'));
        await wait(POLL_MS * 5);
      });

      it('should read it once only', () => {
        expect(reads()).toBe(1);
      });
    });

    describe('when the page is shown again once the import is ready', () => {
      beforeEach(async () => {
        vi.mocked(getImport).mockResolvedValue(page('ready'));
        renderHook(() => useImportReview('i1'));
        await wait(0);
        setVisibility('hidden');
        setVisibility('visible');
        await wait(POLL_MS * 2);
      });

      it('should not read it again', () => {
        expect(reads()).toBe(2);
      });
    });

    describe('when the page is shown again', () => {
      beforeEach(async () => {
        renderHook(() => useImportReview('i1'));
        await wait(0);
        setVisibility('hidden');
        await wait(POLL_MS * 5);
        setVisibility('visible');
        await wait(POLL_MS);
      });

      it('should read it at once, then every 2 s again', () => {
        expect(reads()).toBe(3);
      });
    });

    describe('when it becomes ready', () => {
      beforeEach(async () => {
        vi.mocked(getImport)
          .mockResolvedValueOnce(page('matching'))
          .mockResolvedValueOnce(page('ready'))
          .mockResolvedValueOnce(page('ready', [aRow(0), aRow(1)], 'next'))
          .mockResolvedValueOnce(page('ready', [aRow(2)]));
        ({ result } = renderHook(() => useImportReview('i1')));
        await wait(POLL_MS * 5);
      });

      it('should stop reading it, and load every row, 200 at a time', () => {
        expect([
          reads(),
          vi
            .mocked(getImport)
            .mock.calls.slice(2)
            .map(([, options]) => [options?.limit, options?.cursor]),
          result.current.status === 'ready' && [
            result.current.rows.map((row) => row.position),
            result.current.loadingRows,
          ],
        ]).toEqual([
          4,
          [
            [ROWS_PER_PAGE, undefined],
            [ROWS_PER_PAGE, 'next'],
          ],
          [[0, 1, 2], false],
        ]);
      });
    });

    describe('when the rows are read again', () => {
      let midway: number[] = [];

      beforeEach(async () => {
        vi.mocked(getImport)
          .mockResolvedValueOnce(page('ready'))
          .mockResolvedValueOnce(page('ready', [aRow(0), aRow(1)]));
        ({ result } = renderHook(() => useImportReview('i1')));
        await wait(0);
        let second: (value: ImportDetail) => void = () => {};
        vi.mocked(getImport)
          .mockResolvedValueOnce(page('ready', [aRow(7)], 'next'))
          .mockReturnValueOnce(new Promise((resolve) => (second = resolve)));
        let done: Promise<void> = Promise.resolve();
        act(() => {
          if (result.current.status === 'ready') done = result.current.reload();
        });
        await wait(0);
        midway =
          result.current.status === 'ready' ? result.current.rows.map((row) => row.position) : [];
        second(page('ready', [aRow(8)]));
        await act(() => done);
      });

      it('should keep the rows shown until all the new ones are in', () => {
        expect([
          midway,
          result.current.status === 'ready' && result.current.rows.map((row) => row.position),
        ]).toEqual([
          [0, 1],
          [7, 8],
        ]);
      });
    });

    describe('when the rest of the rows fail to load', () => {
      beforeEach(async () => {
        vi.mocked(getImport)
          .mockResolvedValueOnce(page('ready'))
          .mockResolvedValueOnce(page('ready', [aRow(0)], 'next'))
          .mockRejectedValueOnce(new Error('offline'))
          .mockResolvedValueOnce(page('ready', [aRow(1)]));
        ({ result } = renderHook(() => useImportReview('i1')));
        await wait(0);
        act(() => {
          if (result.current.status === 'ready') result.current.retryRows();
        });
        await wait(0);
      });

      it('should keep the rows loaded, and go on from where they stopped', () => {
        expect([
          vi.mocked(getImport).mock.calls[3]?.[1]?.cursor,
          result.current.status === 'ready' && [
            result.current.rows.map((row) => row.position),
            result.current.rowsError,
          ],
        ]).toEqual(['next', [[0, 1], null]]);
      });
    });
  });
});
