import {
  formatAgo,
  formatCount,
  formatDate,
  formatDay,
  formatLanguage,
  formatMonth,
  formatNames,
  formatPages,
  formatReading,
  formatRuntime,
  formatScore,
  formatSeries,
  localDay,
  utcDay,
} from './format';
import { en } from './words/en';
import { es } from './words/es';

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

  describe('formatLanguage', () => {
    describe.each([
      ['en', 'English', 'English'],
      ['en', 'Spanish', 'inglés'],
      ['es', 'English', 'Spanish'],
      ['ja', 'Spanish', 'japonés'],
      ['zz', 'English', null],
      ['not a code', 'English', null],
    ])('when it is %s, said in %s', (code, language, expected) => {
      it(`should be ${JSON.stringify(expected)}`, () => {
        expect(formatLanguage(code, language === 'Spanish' ? es : en)).toBe(expected);
      });
    });
  });

  describe('formatMonth', () => {
    describe.each([
      ['2023-11-27T15:00:04.000Z', 'English', 'Nov 2023'],
      ['2023-11-27T15:00:04.000Z', 'Spanish', 'nov 2023'],
      // Still December where the API counts, though January east of it.
      ['2026-12-31T23:30:00.000Z', 'English', 'Dec 2026'],
    ])('when it is %s in %s', (moment, language, expected) => {
      it(`should be "${expected}"`, () => {
        expect(formatMonth(moment, language === 'Spanish' ? es : en)).toBe(expected);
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

  describe('localDay', () => {
    describe.each([
      [new Date(2026, 11, 5, 0, 0), '2026-12-05'],
      [new Date(2026, 11, 5, 23, 59), '2026-12-05'],
      [new Date(2027, 0, 9, 12, 0), '2027-01-09'],
    ])('when it is %s where the browser is', (time, expected) => {
      it(`should be ${expected}`, () => {
        expect(localDay(time)).toBe(expected);
      });
    });
  });

  describe('formatDay', () => {
    const TODAY = '2026-12-19';

    describe.each([
      ['2026-12-19', 'Today'],
      ['2026-12-18', 'Yesterday'],
      ['2026-12-20', 'Tomorrow'],
      ['2026-12-24', 'Thursday'],
      ['2026-12-25', 'Friday'],
      ['2026-12-26', 'Dec 26'],
      ['2026-12-13', 'Sunday'],
      ['2026-12-12', 'Dec 12'],
      ['2027-01-15', 'Jan 15'],
    ])('when the date is %s and today is 2026-12-19', (date, expected) => {
      it(`should be "${expected}"`, () => {
        expect(formatDay(date, TODAY)).toBe(expected);
      });
    });
  });

  describe('formatAgo', () => {
    const NOW = new Date(2026, 11, 19, 10, 0);

    describe.each([
      [new Date(2026, 11, 19, 9, 0), 'today'],
      [new Date(2026, 11, 18, 23, 0), 'yesterday'],
      [new Date(2026, 11, 16, 12, 0), '3 days ago'],
      [new Date(2026, 9, 10, 12, 0), '2 months ago'],
      [new Date(2025, 5, 1, 12, 0), 'last year'],
      [new Date(2026, 11, 19, 11, 0), 'today'],
    ])('when the moment is %s', (moment, expected) => {
      it(`should be "${expected}"`, () => {
        expect(formatAgo(moment.toISOString(), NOW)).toBe(expected);
      });
    });

    describe('when the words are Spanish', () => {
      it('should say it in Spanish', () => {
        expect(formatAgo(new Date(2026, 11, 16, 12, 0).toISOString(), NOW, es)).toBe('hace 3 días');
      });
    });
  });

  describe('in Spanish', () => {
    describe.each([
      ['formatDay', () => formatDay('2026-12-19', '2026-12-19', es), 'Hoy'],
      ['formatDay', () => formatDay('2026-12-18', '2026-12-19', es), 'Ayer'],
      ['formatDay', () => formatDay('2026-12-20', '2026-12-19', es), 'Mañana'],
      ['formatDay', () => formatDay('2026-12-24', '2026-12-19', es), 'jueves'],
      ['formatDay', () => formatDay('2027-01-15', '2026-12-19', es), '15 ene'],
      ['formatRuntime', () => formatRuntime(1, es), '1 min'],
      ['formatRuntime', () => formatRuntime(60, es), '1 h'],
      ['formatRuntime', () => formatRuntime(166, es), '2 h 46 min'],
      ['formatCount', () => formatCount(999, es), '999'],
      ['formatCount', () => formatCount(12400, es), '12,4\u00a0mil'],
      ['formatCount', () => formatCount(1250000, es), '1,3\u00a0M'],
      ['formatNames', () => formatNames(['A', 'B'], 2, es), 'A, B'],
      ['formatNames', () => formatNames(['A', 'B', 'C', 'D', 'E'], 2, es), 'A, B y 3 más'],
      ['formatPages', () => formatPages(0, es), '0 páginas'],
      ['formatPages', () => formatPages(1, es), '1 página'],
      ['formatPages', () => formatPages(2, es), '2 páginas'],
      ['formatPages', () => formatPages(12000, es), '12.000 páginas'],
      [
        'formatReading',
        () => formatReading({ currentPage: null, pageTotal: 605, pageCount: null }, es),
        'Leyendo',
      ],
      [
        'formatReading',
        () => formatReading({ currentPage: 120, pageTotal: 605, pageCount: 660 }, es),
        'Página 120 de 605',
      ],
      [
        'formatReading',
        () => formatReading({ currentPage: 120, pageTotal: null, pageCount: 660 }, es),
        'Página 120 de unas 660',
      ],
      [
        'formatReading',
        () => formatReading({ currentPage: 120, pageTotal: null, pageCount: null }, es),
        'Página 120',
      ],
      [
        'formatSeries',
        () => formatSeries({ name: 'Dune', position: '1' }, es),
        'Libro 1 de la saga Dune',
      ],
      [
        'formatSeries',
        () => formatSeries({ name: 'Discworld Series', position: null }, es),
        'Parte de la saga Discworld',
      ],
      ['formatScore', () => formatScore(8.6, es), '8,6'],
      ['formatScore', () => formatScore(8, es), '8,0'],
      ['formatDate', () => formatDate('2026-12-12', es), '12 dic 2026'],
    ])('when %s is asked in Spanish', (_, format, expected) => {
      it(`should be "${expected}"`, () => {
        expect(format()).toBe(expected);
      });
    });
  });

  describe('in English', () => {
    describe.each([
      ['formatPages', () => formatPages(0), '0 pages'],
      ['formatPages', () => formatPages(1), '1 page'],
      ['formatPages', () => formatPages(2), '2 pages'],
      ['formatPages', () => formatPages(1200), '1200 pages'],
      ['formatPages', () => formatPages(12000), '12,000 pages'],
      ['formatScore', () => formatScore(8), '8.0'],
    ])('when %s is asked with numbers above a thousand or none', (_, format, expected) => {
      it(`should be "${expected}"`, () => {
        expect(format()).toBe(expected);
      });
    });
  });
});
