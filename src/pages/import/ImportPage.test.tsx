import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ApiError } from '../../api/client';
import { searchTitles } from '../../api/catalog';
import { applyImport, chooseImportRow, getImport, keepForAllImportRows } from '../../api/imports';
import type {
  Import,
  ImportResultCounts,
  ImportRow,
  ImportRowChoiceInput,
  Title,
} from '../../api/types';
import { createSessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { ImportPage } from './ImportPage';

vi.mock('../../api/imports');
vi.mock('../../api/catalog');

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
        await screen.findByText('Matching your titles…');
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
          screen.getAllByRole('status')[0]?.textContent,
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
        expect(screen.getByRole('region', { name: 'To add' })).toHaveTextContent(
          'DuneFilm · 2021Completed · finished Mar 2, 2024 · ★ 4,54,5 stars',
        );
        expect(screen.getByRole('region', { name: 'To check' })).toHaveTextContent(
          'In the file 11999 · by Ana Pérez, Luis GilCompleted · finished Mar 2, 2024 · ★ 4,54,5 stars',
        );
      });

      it('should count the problems by reason, folded', () => {
        expect([
          screen.getByText('3 notes about the file').closest('details')?.open,
          screen.getAllByText(/\(\d\)$/).map((item) => item.textContent),
        ]).toEqual([false, ['a date that couldn’t be read (2)', 'no name (1)']]);
      });
    });

    describe('choosing', () => {
      let user: ReturnType<typeof userEvent.setup>;
      const emma = { ...dune, id: 'e1', name: 'Emma', year: 2020 } as Title;
      const emma1996 = { ...dune, id: 'e2', name: 'Emma', year: 1996 } as Title;
      const emma2009 = { ...dune, id: 'e3', name: 'Emma', year: 2009, mediaType: 'tv' } as Title;
      const doubtful = aRow(1, 'unresolved', {
        outcome: 'doubtful',
        record: { ...aRow(1, 'new').record, name: 'Emma', mediaType: 'movie' },
        candidates: [emma, emma1996],
      });
      /** The row as the API answers once chosen. */
      const answered = (choice: ImportRowChoiceInput): ImportRow =>
        'skip' in choice
          ? {
              ...doubtful,
              outcome: choice.skip ? 'skipped' : 'doubtful',
              review: { ...doubtful.review, state: choice.skip ? 'skipped' : 'unresolved' },
            }
          : 'titleId' in choice
            ? {
                ...doubtful,
                title: [emma, emma1996, emma2009].find(({ id }) => id === choice.titleId)!,
                choice: { skip: false, titleId: choice.titleId, keep: {} },
                review: { ...doubtful.review, state: 'new' },
              }
            : doubtful;
      const region = (name: string) => screen.getByRole('region', { name });

      beforeEach(async () => {
        user = userEvent.setup();
        vi.mocked(getImport).mockImplementation(async (_id, options) => ({
          import: ready,
          rows: options?.limit === 1 ? [] : [doubtful],
          nextCursor: null,
        }));
        vi.mocked(chooseImportRow).mockImplementation(async (_id, _position, choice) =>
          answered(choice),
        );
        vi.mocked(searchTitles).mockResolvedValue({ data: [emma2009] as never, language: 'en' });
        open();
        await screen.findByRole('region', { name: 'To check' });
      });

      afterEach(() => {
        vi.mocked(chooseImportRow).mockReset();
      });

      describe('when a candidate is picked', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'This one: Emma (1996)' }));
          await screen.findByRole('region', { name: 'To add' });
        });

        it('should send it, move the row to its group, and say so', () => {
          expect([
            vi.mocked(chooseImportRow).mock.calls,
            screen.queryByRole('region', { name: 'To check' }),
            within(region('To add')).getByText('1996', { exact: false }).textContent,
            screen.getByText('Emma moved to To add'),
          ]).toEqual([[['i1', 1, { titleId: 'e2' }]], null, 'Film · 1996', expect.anything()]);
        });
      });

      describe('when a candidate is picked with the keyboard', () => {
        beforeEach(async () => {
          screen.getByRole('button', { name: 'This one: Emma (1996)' }).focus();
          await user.keyboard('{Enter}');
          await screen.findByRole('region', { name: 'To add' });
        });

        it('should take the focus to the row, in its new group', () => {
          expect(document.activeElement).toBe(
            within(region('To add')).getByRole('listitem', { name: 'Emma' }),
          );
        });
      });

      describe('when the row is left out', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'Leave out: Emma' }));
          await screen.findByText('Left out');
        });

        it('should take the focus to the folded group it went to', () => {
          expect(document.activeElement?.textContent).toBe('Left out 1');
        });
      });

      describe('when Change is pressed on the chosen row', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'This one: Emma (1996)' }));
          await user.click(await screen.findByRole('button', { name: 'Change: Emma' }));
        });

        it('should offer the candidates again, where it is', () => {
          expect(
            within(region('To add'))
              .getAllByRole('button', { name: /^This one/ })
              .map((button) => button.getAttribute('aria-label')),
          ).toEqual(['This one: Emma (2020)', 'This one: Emma (1996)']);
        });
      });

      describe('when another is picked after Change', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'This one: Emma (1996)' }));
          await user.click(await screen.findByRole('button', { name: 'Change: Emma' }));
          await user.click(screen.getByRole('button', { name: 'This one: Emma (2020)' }));
          await within(region('To add')).findByText('Film · 2020');
        });

        it('should send it, and stop offering the candidates', () => {
          expect([
            vi.mocked(chooseImportRow).mock.calls.at(-1)?.[2],
            screen.queryAllByRole('button', { name: /^This one/ }),
          ]).toEqual([{ titleId: 'e1' }, []]);
        });
      });

      describe('when the choice cannot be saved', () => {
        beforeEach(async () => {
          vi.mocked(chooseImportRow).mockRejectedValue(new Error('offline'));
          await user.click(screen.getByRole('button', { name: 'This one: Emma (2020)' }));
          await screen.findByRole('alert');
        });

        it('should keep the row where it was, and say so', () => {
          expect([
            within(region('To check')).getByRole('alert').textContent,
            screen.queryByRole('region', { name: 'To add' }),
          ]).toEqual(['That couldn’t be saved. Try again.', null]);
        });
      });

      describe('when the row is left out, then put back', () => {
        let calls: unknown[];
        let leftOut: string | null | undefined;

        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'Leave out: Emma' }));
          const summary = await screen.findByText('Left out');
          leftOut = summary.closest('summary')?.textContent;
          await user.click(summary);
          await user.click(screen.getByRole('button', { name: 'Put back: Emma' }));
          await screen.findByRole('region', { name: 'To check' });
          calls = vi.mocked(chooseImportRow).mock.calls.map(([, , choice]) => choice);
        });

        it('should send each, and move it there and back', () => {
          expect([calls, leftOut]).toEqual([[{ skip: true }, { skip: false }], 'Left out 1']);
        });
      });

      describe('when none of the candidates is it', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'None of these' }));
          await screen.findByRole('dialog', { name: 'Find “Emma”' });
        });

        it("should search for the row's name, in its type", () => {
          expect([
            vi.mocked(searchTitles).mock.calls[0]?.[0],
            screen.getByRole('searchbox', { name: 'Search titles' }),
          ]).toEqual([{ q: 'Emma', type: 'movie', limit: 20 }, expect.anything()]);
        });
      });

      describe('when a title is chosen in the search', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'None of these' }));
          await user.click(await screen.findByRole('button', { name: 'Choose: Emma (2009)' }));
          await screen.findByRole('region', { name: 'To add' });
        });

        it('should send it, close the search, and move the row', () => {
          expect([
            vi.mocked(chooseImportRow).mock.calls[0]?.[2],
            screen.queryByRole('dialog'),
            within(region('To add')).getByText('2009', { exact: false }).textContent,
          ]).toEqual([{ titleId: 'e3' }, null, 'Series · 2009']);
        });
      });

      describe('when the choice from the search cannot be saved', () => {
        beforeEach(async () => {
          vi.mocked(chooseImportRow).mockRejectedValue(new Error('offline'));
          await user.click(screen.getByRole('button', { name: 'None of these' }));
          await user.click(await screen.findByRole('button', { name: 'Choose: Emma (2009)' }));
          await within(screen.getByRole('dialog')).findByRole('alert');
        });

        it('should stay open, and say so', () => {
          expect(within(screen.getByRole('dialog')).getByRole('alert').textContent).toBe(
            'That couldn’t be saved. Try again.',
          );
        });
      });
    });

    describe('differences', () => {
      let user: ReturnType<typeof userEvent.setup>;
      /** A row on the list whose every difference has `choice`, as the API answers it. */
      const onList = (choice: 'mine' | 'imported' | 'defaults'): ImportRow => {
        const pick = <T extends string>(fallback: T) =>
          (choice === 'defaults' ? fallback : choice) as T;
        const status = pick<'mine' | 'imported'>('mine');
        const dates = pick<'mine' | 'imported'>('imported');
        const rating = pick<'mine' | 'imported'>('mine');
        return aRow(5, 'on_list', {
          title: dune,
          review: {
            state: 'on_list',
            entry: {
              status: 'in_progress',
              startedOn: null,
              finishedOn: null,
              rating: 6,
              notes: 'Mine',
            },
            differences: {
              status: {
                mine: 'in_progress',
                imported: 'completed',
                differs: true,
                choice: status,
                result: status === 'mine' ? 'in_progress' : 'completed',
              },
              dates: {
                mine: { startedOn: null, finishedOn: null },
                imported: { startedOn: null, finishedOn: '2024-03-02' },
                differs: false,
                choice: dates,
                result: { startedOn: null, finishedOn: dates === 'imported' ? '2024-03-02' : null },
              },
              rating: {
                mine: 6,
                imported: 9,
                differs: true,
                choice: rating,
                result: rating === 'mine' ? 6 : 9,
              },
              notes: {
                mine: 'Mine',
                imported: 'From the file',
                differs: true,
                choice: pick<'mine' | 'imported' | 'both'>('mine'),
                result: 'Mine',
              },
            },
            ratingNotApplied: status === 'mine',
          },
        });
      };
      const group = (name: string) => screen.getByRole('group', { name: new RegExp(`^${name}`) });
      const picked = (name: string) =>
        within(group(name))
          .getAllByRole('radio')
          .filter((radio) => (radio as HTMLInputElement).checked)
          .map((radio) => radio.closest('label')?.textContent);

      beforeEach(async () => {
        user = userEvent.setup();
        let rows = [onList('defaults')];
        vi.mocked(getImport).mockImplementation(async (_id, options) => ({
          import: ready,
          rows: options?.limit === 1 ? [] : rows,
          nextCursor: null,
        }));
        vi.mocked(chooseImportRow).mockImplementation(async (_id, _position, choice) => {
          const row = onList('defaults');
          if ('keep' in choice && choice.keep.dates)
            row.review.differences.dates!.choice = choice.keep.dates;
          return row;
        });
        vi.mocked(keepForAllImportRows).mockImplementation(async (_id, keep) => {
          rows = [onList(keep)];
          return ready;
        });
        open();
        await screen.findByRole('region', { name: 'Already on your list' });
      });

      afterEach(() => {
        vi.mocked(chooseImportRow).mockReset();
        vi.mocked(keepForAllImportRows).mockReset();
      });

      describe('when a row on your list differs', () => {
        it("should show each difference with the API's default picked, and which differ", () => {
          expect([
            ['Status', 'Dates', 'Rating', 'Notes'].map((name) => [
              group(name).querySelector('legend')?.textContent,
              picked(name),
            ]),
            within(group('Notes'))
              .getAllByRole('radio')
              .map((radio) => radio.closest('label')?.textContent),
          ]).toEqual([
            [
              ['StatusDiffers', ['YoursIn progress']],
              ['Dates', ['ImportedFinished Mar 2, 2024']],
              ['RatingDiffers', ['Yours★ 33 stars']],
              ['NotesDiffers', ['YoursMine']],
            ],
            ['YoursMine', 'ImportedFrom the file', 'Both'],
          ]);
        });

        it('should say the rating waits for the title to be finished', () => {
          expect(screen.getByText('The rating is saved once it’s finished.')).toBeInTheDocument();
        });

        it('should show what it will be: yours, with the imported date', () => {
          expect(
            within(screen.getByRole('region', { name: 'Already on your list' })).getByText(
              /^In progress · /,
            ).textContent,
          ).toBe('In progress · finished Mar 2, 2024 · ★ 33 stars');
        });
      });

      describe('when yours is picked for the dates', () => {
        beforeEach(async () => {
          await user.click(within(group('Dates')).getByRole('radio', { name: /^Yours/ }));
          await within(group('Dates')).findByRole('radio', { name: /^Yours/, checked: true });
        });

        it('should send it, and show the row as answered', () => {
          expect([vi.mocked(chooseImportRow).mock.calls[0]?.[2], picked('Dates')]).toEqual([
            { keep: { dates: 'mine' } },
            ['YoursNo dates'],
          ]);
        });
      });

      describe('when the imported is used everywhere', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'Use imported everywhere' }));
          await screen.findByRole('button', { name: 'Back to the defaults' });
        });

        it('should send it, read the rows again, and offer the defaults back', () => {
          expect([
            vi.mocked(keepForAllImportRows).mock.calls[0]?.[1],
            picked('Status'),
            picked('Rating'),
          ]).toEqual(['imported', ['ImportedCompleted'], ['Imported★ 4,54,5 stars']]);
        });
      });

      describe('when the defaults are put back', () => {
        beforeEach(async () => {
          await user.click(screen.getByRole('button', { name: 'Keep mine everywhere' }));
          await user.click(await screen.findByRole('button', { name: 'Back to the defaults' }));
          await within(group('Dates')).findByRole('radio', { name: /^Imported/, checked: true });
        });

        it('should send it, and stop offering them', () => {
          expect([
            vi.mocked(keepForAllImportRows).mock.calls.map(([, keep]) => keep),
            screen.queryByRole('button', { name: 'Back to the defaults' }),
            picked('Dates'),
          ]).toEqual([['mine', 'defaults'], null, ['ImportedFinished Mar 2, 2024']]);
        });
      });

      describe('when using one side everywhere fails', () => {
        beforeEach(async () => {
          vi.mocked(keepForAllImportRows).mockRejectedValue(new Error('offline'));
          await user.click(screen.getByRole('button', { name: 'Keep mine everywhere' }));
          await screen.findByRole('alert');
        });

        it('should say so, and keep the rows as they were', () => {
          expect([screen.getByRole('alert').textContent, picked('Dates')]).toEqual([
            'That couldn’t be changed. Try again.',
            ['ImportedFinished Mar 2, 2024'],
          ]);
        });
      });
    });

    describe('applying', () => {
      const user = userEvent.setup();
      const applied: Import = { ...ready, status: 'applied' };
      const results: ImportResultCounts = {
        added: 1,
        updated: 0,
        kept: 0,
        same: 1,
        duplicate: 0,
        skipped: 0,
        unresolved: 1,
        ratingNotApplied: 0,
        episodesMarked: 0,
        episodesNotFound: 0,
      };
      const done = (outcome: NonNullable<ImportRow['result']>['outcome']): ImportRow['result'] => ({
        outcome,
        ratingNotApplied: false,
        episodesMarked: 0,
        episodesNotFound: 0,
      });
      const rowsOf = (found: Import): ImportRow[] => {
        const after = (result: ImportRow['result']) =>
          found.status === 'applied' ? { result } : {};
        return [
          aRow(0, 'new', { title: dune, ...after(done('added')) }),
          aRow(1, 'unresolved', { outcome: 'doubtful', ...after(done('unresolved')) }),
          aRow(2, 'same', {
            title: { ...dune, id: 't2', name: 'Arrival' },
            ...after(done('same')),
          }),
        ];
      };
      // The import as it is now: applied once `applyImport` has answered.
      let now: Import;
      const answer = () => {
        vi.mocked(getImport).mockImplementation(async () => ({
          import: now,
          rows: rowsOf(now),
          nextCursor: null,
        }));
      };

      describe('when the import is ready', () => {
        beforeEach(async () => {
          now = ready;
          answer();
          open();
          await screen.findByRole('region', { name: 'To check' });
        });

        it('should offer to add what changes your list, and say what is left out', () => {
          expect([
            screen.getByRole('button', { name: 'Add 1 title' }).hasAttribute('disabled'),
            screen.getByText('1 to check will be left out').tagName,
          ]).toEqual([false, 'P']);
        });
      });

      describe('when the titles are being added', () => {
        beforeEach(async () => {
          now = ready;
          answer();
          vi.mocked(applyImport).mockReturnValue(new Promise(() => undefined));
          open();
          await user.click(await screen.findByRole('button', { name: 'Add 1 title' }));
        });

        it('should say so, and not be pressed again', () => {
          expect(screen.getByRole('button', { name: 'Adding…' })).toBeDisabled();
        });
      });

      describe('when the titles are added', () => {
        beforeEach(async () => {
          now = ready;
          answer();
          vi.mocked(applyImport).mockImplementation(async () => {
            now = applied;
            return { import: applied, results };
          });
          open();
          await user.click(await screen.findByRole('button', { name: 'Add 1 title' }));
          await screen.findByRole('link', { name: 'See your Library' });
        });

        it('should add that import, say what was done, focus it, and link to the Library', () => {
          expect([
            vi.mocked(applyImport).mock.calls,
            document.activeElement?.textContent,
            screen.getByRole('link', { name: 'See your Library' }).getAttribute('href'),
            screen.getAllByRole('status')[0]?.textContent,
          ]).toEqual([[['i1']], '1 added · 1 left as it was · 1 not found', '/library', 'Added']);
        });

        it('should show the review no more', () => {
          expect([
            screen.queryByRole('region', { name: 'To check' }),
            screen.queryByRole('button', { name: /^Add / }),
          ]).toEqual([null, null]);
        });
      });

      describe('when the titles cannot be added', () => {
        beforeEach(async () => {
          now = ready;
          answer();
          vi.mocked(applyImport).mockRejectedValue(new Error('offline'));
          open();
          await user.click(await screen.findByRole('button', { name: 'Add 1 title' }));
          await screen.findByRole('alert');
        });

        it('should say so, keep the review, and let it be tried again', () => {
          expect([
            screen.getByRole('alert').textContent,
            screen.getByRole('region', { name: 'To check' }).tagName,
            screen.getByRole('button', { name: 'Add 1 title' }).hasAttribute('disabled'),
          ]).toEqual(['The titles couldn’t be added. Try again.', 'SECTION', false]);
        });
      });

      describe('when the import was applied before', () => {
        beforeEach(async () => {
          now = applied;
          answer();
          open();
          await screen.findByRole('link', { name: 'See your Library' });
        });

        it("should say what was done from the rows' results, without the review", () => {
          expect([
            screen.getByText(/ added · /).textContent,
            document.activeElement === screen.getByText(/ added · /),
            screen.queryByRole('region', { name: 'To add' }),
          ]).toEqual(['1 added · 1 left as it was · 1 not found', false, null]);
        });
      });

      describe('when nothing would change your list', () => {
        beforeEach(async () => {
          vi.mocked(getImport).mockResolvedValue({
            import: ready,
            rows: [aRow(0, 'same', { title: dune })],
            nextCursor: null,
          });
          open();
          await screen.findByText('Same as your list');
        });

        it('should not offer to add any', () => {
          expect(screen.getByRole('button', { name: 'Add 0 titles' })).toBeDisabled();
        });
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
