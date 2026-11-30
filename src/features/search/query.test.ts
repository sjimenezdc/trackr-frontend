import { normalizeQuery } from './query';

describe('query', () => {
  describe('normalizeQuery', () => {
    describe.each([
      ['plain text', 'matrix', 'matrix'],
      ['spaces around', '  the matrix \n', 'the matrix'],
      ['only spaces', '   ', ''],
      ['nothing', '', ''],
      ['200 characters', 'a'.repeat(200), 'a'.repeat(200)],
      ['201 characters', 'a'.repeat(201), 'a'.repeat(200)],
      ['200 characters after spaces', `   ${'a'.repeat(200)}`, 'a'.repeat(200)],
      ['201 emoji', '🎬'.repeat(201), '🎬'.repeat(200)],
      ['a space where it is cut', `${'a'.repeat(199)} b`, 'a'.repeat(199)],
    ])('when given %s', (_label, text, expected) => {
      it('should return what to search for', () => {
        expect(normalizeQuery(text)).toBe(expected);
      });
    });
  });
});
