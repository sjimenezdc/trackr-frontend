import type { Import, ImportRow } from '../../api/types';
import { en } from '../../lib/words/en';
import { es } from '../../lib/words/es';
import {
  datesText,
  episodesText,
  groupOf,
  groupRows,
  problemsByReason,
  progressText,
  type ReviewGroup,
  willOf,
} from './review';

const aRow = (
  position: number,
  state: ImportRow['review']['state'],
  outcome: ImportRow['outcome'] = 'sure',
  episodes?: ImportRow['review']['episodes'],
): ImportRow => ({
  position,
  row: position + 2,
  file: null,
  record: {
    ids: [],
    name: `Row ${position}`,
    creators: [],
    year: null,
    startedOn: null,
    finishedOn: null,
    notes: null,
    rating: null,
    review: null,
    episodes: [],
  },
  outcome,
  candidates: [],
  choice: { skip: false, keep: {} },
  review: { state, differences: {}, ratingNotApplied: false, ...(episodes && { episodes }) },
});
const anImport = (overrides: Partial<Import> = {}): Import => ({
  id: 'i1',
  source: 'goodreads',
  status: 'matching',
  rowCount: 1204,
  counts: { pending: 892, sure: 300, doubtful: 12, notFound: 0, skipped: 0 },
  problems: [],
  createdAt: '2026-12-25T10:00:00Z',
  finishedAt: null,
  ...overrides,
});
const problem = (reason: Import['problems'][number]['reason']) => ({
  row: 3,
  file: null,
  reason,
  detail: null,
});

describe('review', () => {
  describe('groupOf', () => {
    describe.each([
      ['pending', 'pending', null],
      ['unresolved', 'doubtful', 'check'],
      ['unresolved', 'not_found', 'notFound'],
      ['unresolved', 'sure', 'notFound'],
      ['skipped', 'skipped', 'leftOut'],
      ['new', 'sure', 'add'],
      ['new', 'doubtful', 'add'],
      ['on_list', 'sure', 'onList'],
      ['same', 'sure', 'same'],
    ] as const)('when the row is %s, matched %s', (state, outcome, expected) => {
      let row: ImportRow;

      beforeEach(() => {
        row = aRow(0, state, outcome);
      });

      it(`should go in ${expected}`, () => {
        expect(groupOf(row)).toBe(expected);
      });
    });
  });

  describe('groupRows', () => {
    describe('when rows of every kind are mixed', () => {
      let rows: ImportRow[];

      beforeEach(() => {
        rows = [
          aRow(0, 'same'),
          aRow(1, 'new'),
          aRow(2, 'unresolved', 'doubtful'),
          aRow(3, 'skipped', 'skipped'),
          aRow(4, 'new'),
          aRow(5, 'on_list'),
          aRow(6, 'unresolved', 'not_found'),
          aRow(7, 'pending', 'pending'),
        ];
      });

      it('should give the groups in order, each in file order, none empty or pending', () => {
        expect(
          groupRows(rows).map(([group, found]) => [group, found.map((row) => row.position)]),
        ).toEqual<[ReviewGroup, number[]][]>([
          ['check', [2]],
          ['onList', [5]],
          ['add', [1, 4]],
          ['notFound', [6]],
          ['same', [0]],
          ['leftOut', [3]],
        ]);
      });
    });
  });

  describe('progressText', () => {
    describe('when 312 of 1204 rows are matched', () => {
      let found: Import;

      beforeEach(() => {
        found = anImport();
      });

      it('should say so in each language', () => {
        expect([progressText(found, en), progressText(found, es)]).toEqual([
          '312 of 1204 matched',
          '312 de 1204 buscados',
        ]);
      });
    });

    describe('when many thousands are', () => {
      let found: Import;

      beforeEach(() => {
        found = anImport({
          rowCount: 20000,
          counts: { pending: 8000, sure: 12000, doubtful: 0, notFound: 0, skipped: 0 },
        });
      });

      it('should group the digits as the website does', () => {
        expect(progressText(found, en)).toBe('12,000 of 20,000 matched');
      });
    });
  });

  describe('episodesText', () => {
    describe('when the row is not a series with episodes', () => {
      it('should say nothing', () => {
        expect(episodesText(aRow(0, 'new'), en)).toBeNull();
      });
    });

    describe('when it marks some, and some are not found', () => {
      let row: ImportRow;

      beforeEach(() => {
        row = aRow(0, 'new', 'sure', {
          toMark: 24,
          notFound: [
            { season: 3, first: 14, last: 16 },
            { season: 5, first: 2, last: 2 },
          ],
          notFoundCount: 4,
        });
      });

      it('should say how many, and which are not found, in each language', () => {
        expect([episodesText(row, en), episodesText(row, es)]).toEqual([
          ['Marks 24 episodes', '4 not found: S3 E14 to E16, S5 E2'],
          ['Marca 24 episodios', '4 no encontrados: T3 E14 a E16, T5 E2'],
        ]);
      });
    });

    describe('when there is one to mark', () => {
      let row: ImportRow;

      beforeEach(() => {
        row = aRow(0, 'on_list', 'sure', { toMark: 1, notFound: [], notFoundCount: 0 });
      });

      it('should say one', () => {
        expect(episodesText(row, en)).toEqual(['Marks 1 episode']);
      });
    });

    describe('when every one is already watched', () => {
      let row: ImportRow;

      beforeEach(() => {
        row = aRow(0, 'same', 'sure', { toMark: 0, notFound: [], notFoundCount: 0 });
      });

      it('should say so', () => {
        expect(episodesText(row, en)).toEqual(['All watched already']);
      });
    });
  });

  describe('problemsByReason', () => {
    describe('when the file has problems of two reasons', () => {
      let found: Import;

      beforeEach(() => {
        found = anImport({
          problems: [
            problem('no_name'),
            problem('not_film_or_series'),
            problem('not_film_or_series'),
          ],
        });
      });

      it('should count each reason, most first, in words', () => {
        expect(problemsByReason(found, en)).toEqual([
          { reason: en.imports.reasons['not_film_or_series'], count: 2 },
          { reason: en.imports.reasons['no_name'], count: 1 },
        ]);
      });
    });
  });

  describe('willOf', () => {
    describe("when the row is on your list, with the file's status and dates kept", () => {
      let row: ImportRow;

      beforeEach(() => {
        row = aRow(0, 'on_list');
        row.review.entry = {
          status: 'in_progress',
          startedOn: null,
          finishedOn: null,
          rating: 6,
          notes: null,
        };
        row.review.differences = {
          status: {
            mine: 'in_progress',
            imported: 'completed',
            differs: true,
            choice: 'imported',
            result: 'completed',
          },
          dates: {
            mine: { startedOn: null, finishedOn: null },
            imported: { startedOn: null, finishedOn: '2024-03-02' },
            differs: false,
            choice: 'imported',
            result: { startedOn: null, finishedOn: '2024-03-02' },
          },
        };
      });

      it('should be your entry with each result', () => {
        expect(willOf(row)).toEqual({ status: 'completed', finishedOn: '2024-03-02', rating: 6 });
      });
    });

    describe('when the row is not on your list', () => {
      let row: ImportRow;

      beforeEach(() => {
        row = aRow(0, 'new');
        row.record = { ...row.record, status: 'planned', rating: 8 };
      });

      it('should be what the file says', () => {
        expect(willOf(row)).toEqual({ status: 'planned', finishedOn: null, rating: 8 });
      });
    });
  });

  describe('datesText', () => {
    describe.each([
      [{ startedOn: null, finishedOn: null }, 'No dates', 'Sin fechas'],
      [
        { startedOn: '2024-03-01', finishedOn: '2024-03-02' },
        'Started Mar 1, 2024 · finished Mar 2, 2024',
        'Empezado el 1 mar 2024 · terminado el 2 mar 2024',
      ],
      [
        { startedOn: null, finishedOn: '2024-03-02' },
        'Finished Mar 2, 2024',
        'Terminado el 2 mar 2024',
      ],
    ])('when the dates are %j', (dates, english, spanish) => {
      it('should say them in each language', () => {
        expect([datesText(dates, en), datesText(dates, es)]).toEqual([english, spanish]);
      });
    });
  });
});
