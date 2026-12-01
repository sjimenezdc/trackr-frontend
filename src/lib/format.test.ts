import { formatCount, formatRuntime, formatScore } from './format';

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
});
