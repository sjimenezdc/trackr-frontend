import { en } from '../lib/words/index';
import { es } from '../lib/words/es';
import { ApiError } from './client';
import { errorMessage } from './errorMessage';

describe('errorMessage', () => {
  describe('errorMessage', () => {
    const messages = { tooMany: 'Too many.', other: 'Other.' };

    describe.each([
      ['a 429', new ApiError(429), en, 'Too many. Wait a moment and try again.'],
      [
        'no answer',
        new ApiError(null),
        en,
        'Trackr can’t be reached. Check your connection and try again.',
      ],
      ['a 500', new ApiError(500), en, 'Other.'],
      ['something else', new Error('x'), en, 'Other.'],
      [
        'a 429, in Spanish',
        new ApiError(429),
        es,
        'Too many. Espera un momento y vuelve a intentarlo.',
      ],
      [
        'no answer, in Spanish',
        new ApiError(null),
        es,
        'No se puede conectar con Trackr. Revisa tu conexión y vuelve a intentarlo.',
      ],
    ])('when the error is %s', (_, error, words, expected) => {
      it(`should say "${expected}"`, () => {
        expect(errorMessage(error, messages, words)).toBe(expected);
      });
    });

    describe('when no words are given', () => {
      it('should say it in English', () => {
        expect(errorMessage(new ApiError(null), messages)).toMatch(/^Trackr can’t be reached/);
      });
    });
  });
});
