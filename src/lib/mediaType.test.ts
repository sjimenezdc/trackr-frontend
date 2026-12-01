import { isMediaType } from './mediaType';

describe('mediaType', () => {
  describe('isMediaType', () => {
    describe.each([
      ['movie', true],
      ['tv', true],
      ['book', true],
      ['anime', true],
      ['manga', true],
      ['podcast', false],
      ['Movie', false],
      ['', false],
      [null, false],
      // Every object has these.
      ['constructor', false],
      ['toString', false],
      ['__proto__', false],
    ])('when given %j', (text, expected) => {
      it(`should return ${expected}`, () => {
        expect(isMediaType(text)).toBe(expected);
      });
    });
  });
});
