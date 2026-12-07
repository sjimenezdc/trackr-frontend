import {
  formatCount,
  formatDate,
  formatNames,
  formatPages,
  formatReading,
  formatRuntime,
  formatScore,
  formatSeries,
  utcDay,
} from './format';

describe('format', () => {
  describe('formatRuntime', () => {
    describe.each([
      [1, '1m'],
      [45, '45m'],
      [60, '1h'],
      [61, '1h 1m'],
      [120, '2h'],
      [166, '2h 46m'],
      [1500, '25h'],
    ])('when it takes %i minutes', (minutes, expected) => {
      it(`should be "${expected}"`, () => {
        expect(formatRuntime(minutes)).toBe(expected);
      });
    });
  });

  describe('formatCount', () => {
    describe.each([
      [1, '1'],
      [999, '999'],
      [1000, '1k'],
      [12400, '12.4k'],
      [340000, '340k'],
      [1250000, '1.3M'],
    ])('when there are %i', (count, expected) => {
      it(`should be "${expected}"`, () => {
        expect(formatCount(count)).toBe(expected);
      });
    });
  });

  describe('formatNames', () => {
    describe.each([
      [[], ''],
      [['Frank Herbert'], 'Frank Herbert'],
      [['A', 'B'], 'A, B'],
      [['A', 'B', 'C'], 'A, B and 1 more'],
      [['A', 'B', 'C', 'D', 'E'], 'A, B and 3 more'],
    ])('when the names are %j and two fit', (names, expected) => {
      it(`should be "${expected}"`, () => {
        expect(formatNames(names, 2)).toBe(expected);
      });
    });
  });

  describe('formatPages', () => {
    describe.each([
      [1, '1 page'],
      [2, '2 pages'],
      [605, '605 pages'],
    ])('when there are %i', (pages, expected) => {
      it(`should be "${expected}"`, () => {
        expect(formatPages(pages)).toBe(expected);
      });
    });
  });

  describe('formatReading', () => {
    describe.each([
      [{ currentPage: 120, pageTotal: 605, pageCount: 660 }, 'Page 120 of 605'],
      [{ currentPage: 120, pageTotal: null, pageCount: 660 }, 'Page 120 of about 660'],
      [{ currentPage: 120, pageTotal: null, pageCount: null }, 'Page 120'],
      [{ currentPage: null, pageTotal: 605, pageCount: 660 }, 'Reading'],
    ])('when the reading is %j', (reading, expected) => {
      it(`should be "${expected}"`, () => {
        expect(formatReading(reading)).toBe(expected);
      });
    });
  });

  describe('formatSeries', () => {
    describe.each([
      [{ name: 'Dune', position: '1' }, 'Book 1 of the Dune series'],
      [{ name: 'Dune', position: null }, 'Part of the Dune series'],
      [{ name: 'Empyrean', position: '2.5' }, 'Book 2.5 of the Empyrean series'],
      [{ name: 'The Expanse', position: '3' }, 'Book 3 of The Expanse series'],
      [{ name: 'Discworld Series', position: '1' }, 'Book 1 of the Discworld Series'],
      [{ name: 'Theodora', position: '1' }, 'Book 1 of the Theodora series'],
    ])('when the series is %j', (series, expected) => {
      it(`should be "${expected}"`, () => {
        expect(formatSeries(series)).toBe(expected);
      });
    });
  });

  describe('formatScore', () => {
    describe.each([
      [0, '0.0'],
      [8, '8.0'],
      [8.64, '8.6'],
      [8.66, '8.7'],
      [10, '10.0'],
    ])('when it is %d', (score, expected) => {
      it(`should be "${expected}"`, () => {
        expect(formatScore(score)).toBe(expected);
      });
    });
  });

  describe('formatDate', () => {
    describe.each([
      ['2008-01-20', 'Jan 20, 2008'],
      ['2024-12-31', 'Dec 31, 2024'],
      ['2024-01-01', 'Jan 1, 2024'],
    ])('when it is %s', (date, expected) => {
      it(`should be "${expected}"`, () => {
        expect(formatDate(date)).toBe(expected);
      });
    });
  });

  describe('utcDay', () => {
    describe.each([
      ['2026-12-05T00:00:00.000Z', '2026-12-05'],
      ['2026-12-05T23:59:59.999Z', '2026-12-05'],
      ['2026-12-06T00:30:00+02:00', '2026-12-05'],
    ])('when it is %s', (time, expected) => {
      it(`should be ${expected}`, () => {
        expect(utcDay(new Date(time))).toBe(expected);
      });
    });
  });
});
