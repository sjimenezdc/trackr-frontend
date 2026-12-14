import { afterTap, ratingNumber, starFill, starsWords } from './rating';
import { es } from './words/es';

describe('rating', () => {
  describe('ratingNumber', () => {
    describe.each([
      [1, '0,5'],
      [2, '1'],
      [8, '4'],
      [9, '4,5'],
      [10, '5'],
    ])('when the rating is %i', (value, expected) => {
      it(`should be "${expected}"`, () => {
        expect(ratingNumber(value)).toBe(expected);
      });
    });
  });

  describe('starsWords', () => {
    describe.each([
      [1, '0,5 stars'],
      [2, '1 star'],
      [9, '4,5 stars'],
    ])('when the rating is %i', (value, expected) => {
      it(`should be "${expected}"`, () => {
        expect(starsWords(value)).toBe(expected);
      });
    });
  });

  describe('starsWords in Spanish', () => {
    describe.each([
      [1, '0,5 estrellas'],
      [2, '1 estrella'],
      [9, '4,5 estrellas'],
    ])('when the rating is %i', (value, expected) => {
      it(`should be "${expected}"`, () => {
        expect(starsWords(value, es)).toBe(expected);
      });
    });
  });

  describe('afterTap', () => {
    describe.each<[string, number | null, number, number]>([
      ['nothing is rated, the fourth star', null, 4, 8],
      ['4 stars, the fourth star again', 8, 4, 7],
      ['3,5 stars, the half star again', 7, 4, 8],
      ['4 stars, the second star', 8, 2, 4],
      ['4 stars, the fifth star', 8, 5, 10],
      ['0,5 stars, the first star again', 1, 1, 2],
      ['1 star, the first star again', 2, 1, 1],
    ])('when it is %s', (_label, value, star, expected) => {
      it(`should be ${expected}`, () => {
        expect(afterTap(value, star)).toBe(expected);
      });
    });
  });

  describe('starFill', () => {
    describe.each<[number | null, string[]]>([
      [null, ['empty', 'empty', 'empty', 'empty', 'empty']],
      [1, ['half', 'empty', 'empty', 'empty', 'empty']],
      [9, ['full', 'full', 'full', 'full', 'half']],
      [10, ['full', 'full', 'full', 'full', 'full']],
    ])('when the rating is %s', (value, expected) => {
      it(`should light ${expected.join(', ')}`, () => {
        expect([1, 2, 3, 4, 5].map((star) => starFill(value, star))).toEqual(expected);
      });
    });
  });
});
