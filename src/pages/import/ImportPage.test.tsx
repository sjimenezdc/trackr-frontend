import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ApiError } from '../../api/client';
import { getImport } from '../../api/imports';
import type { Import, ImportRow, Title } from '../../api/types';
import { createSessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { ImportPage } from './ImportPage';

vi.mock('../../api/imports');

const matching: Import = {
  id: 'i1',
  source: 'letterboxd',
  status: 'matching',
  rowCount: 3,
  counts: { pending: 3, sure: 0, doubtful: 0, notFound: 0, skipped: 0 },
  problems: [],
  createdAt: '2026-12-25T10:00:00Z',
  finishedAt: null,
};

const ready: Import = {
  ...matching,
  status: 'ready',
  counts: { pending: 0, sure: 2, doubtful: 1, notFound: 1, skipped: 0 },
  problems: [
    { row: 4, file: null, reason: 'no_name', detail: null },
    { row: 7, file: null, reason: 'bad_date', detail: null },
    { row: 9, file: null, reason: 'bad_date', detail: null },
  ],
};
const dune: Title = {
  id: 't1',
  mediaType: 'movie',
  name: 'Dune',
  year: 2021,
  coverUrl: null,
} as Title;
const aRow = (
  position: number,
  state: ImportRow['review']['state'],
  overrides: Partial<ImportRow> = {},
): ImportRow => ({
  position,
  row: position + 2,
  file: null,
  record: {
    ids: [],
    name: `In the file ${position}`,
    creators: ['Ana Pérez', 'Luis Gil'],
    year: 1999,
    status: 'completed',
    startedOn: null,
    finishedOn: '2024-03-02',
    notes: null,
    rating: 9,
    review: null,
    episodes: [],
  },
  outcome: 'sure',
  candidates: [],
  choice: { skip: false, keep: {} },
  review: { state, differences: {}, ratingNotApplied: false },
  ...overrides,
});

describe('ImportPage', () => {
  const open = () => {
    const session = createSessionStore();
    session.signIn({ id: '1', name: 'Ana', picture: null, language: 'en-US' });
    const router = createMemoryRouter(
      [{ path: '/library/import/:importId', element: <ImportPage /> }],
      { initialEntries: ['/library/import/i1'] },
    );
    render(
      <SessionContext value={{ store: session, signInOffered: true }}>
        <RouterProvider router={router} />
      </SessionContext>,
    );
  };

  describe('ImportPage', () => {
    describe('when the import is being matched', () => {
      beforeEach(async () => {
        vi.mocked(getImport).mockResolvedValue({ import: matching, rows: [], nextCursor: null });
        open();
        await screen.findByRole('status');
      });

      it('should show how far it is', () => {
        expect(screen.getByRole('progressbar', { name: '0 of 3 matched' })).toHaveAttribute(
          'value',
          '0',
        );
      });

      it('should name it by its source and day, say so, and link back', () => {
        expect([
          screen.getByRole('heading', { level: 1 }).textContent,
          screen.getByRole('status').textContent,
          screen.getByRole('link', { name: '‹ Import your lists' }).getAttribute('href'),
        ]).toEqual(['Letterboxd · Dec 25, 2026', 'Matching your titles…', '/library/import']);
      });
    });

    describe('when the import is ready', () => {
      beforeEach(async () => {
        vi.mocked(getImport).mockImplementation(async (_id, options) =>
          options?.limit === 1
            ? { import: ready, rows: [], nextCursor: null }
            : {
                import: ready,
                rows: [
                  aRow(0, 'new', { title: dune }),
                  aRow(1, 'unresolved', { outcome: 'doubtful' }),
                  aRow(2, 'unresolved', { outcome: 'not_found' }),
                  aRow(3, 'same', {
                    title: { ...dune, id: 't2', name: 'Arrival', year: 2016 },
                    review: {
                      state: 'same',
                      entry: {
                        status: 'completed',
                        startedOn: null,
                        finishedOn: null,
                        rating: null,
                        notes: null,
                      },
                      differences: {},
                      ratingNotApplied: false,
                    },
                  }),
                ],
                nextCursor: null,
              },
        );
        open();
        await screen.findByRole('region', { name: 'To check' });
      });

      it('should show the groups in order with their counts, the folded ones last', () => {
        expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
          'To check 1',
          'To add 1',
          'Not found 1',
          'Same as your list 1',
        ]);
      });

      it("should show a row's title, or else what the file says, and what it will be", () => {
        expect([
          within(screen.getByRole('region', { name: 'To add' })).getByRole('listitem').textContent,
          within(screen.getByRole('region', { name: 'To check' })).getByRole('listitem')
            .textContent,
        ]).toEqual([
          'DuneDuneFilm · 2021Completed · finished Mar 2, 2024 · ★ 4,54,5 stars',
          'In the file 1In the file 11999 · by Ana Pérez, Luis GilCompleted · finished Mar 2, 2024 · ★ 4,54,5 stars',
        ]);
      });

      it('should count the problems by reason, folded', () => {
        expect([
          screen.getByText('3 notes about the file').closest('details')?.open,
          screen.getAllByText(/\(\d\)$/).map((item) => item.textContent),
        ]).toEqual([false, ['a date that couldn’t be read (2)', 'no name (1)']]);
      });
    });

    describe('when there is no such import', () => {
      beforeEach(async () => {
        vi.mocked(getImport).mockRejectedValue(new ApiError(404));
        open();
        await screen.findByText('There is no such import.');
      });

      it('should say so', () => {
        expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Import your lists');
      });
    });
  });
});
