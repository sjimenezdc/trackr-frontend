import { en } from './en';
import { es } from './es';
import { matchLanguage, wordsFor, type Words } from './index';

describe('words', () => {
  describe('wordsFor', () => {
    describe.each([
      ['en-US', en],
      ['es-ES', es],
      ['es-MX', es],
      ['ES', es],
      ['fr-FR', en],
      ['', en],
    ])('when the language is %j', (language, expected) => {
      it(`should give the ${expected.language} words`, () => {
        expect(wordsFor(language)).toBe(expected);
      });
    });
  });

  describe('matchLanguage', () => {
    describe.each([
      [['es-ES', 'en'], ['en-US', 'es-ES'], 'es-ES'],
      [['es-MX', 'es'], ['en-US', 'es-ES'], 'es-ES'],
      [['fr-FR', 'es'], ['en-US', 'es-ES'], 'es-ES'],
      [['EN-gb'], ['en-US', 'en-GB'], 'en-GB'],
      [['fr-FR', 'de'], ['en-US', 'es-ES'], 'en-US'],
      [[], ['en-US', 'es-ES'], 'en-US'],
    ] as const)('when the browser asks for %j of %j', (wanted, listed, expected) => {
      it(`should match ${expected}`, () => {
        expect(matchLanguage(wanted, listed)).toBe(expected);
      });
    });
  });

  describe('es', () => {
    /** Each word, as text: a word with values is said with these. */
    const said = (words: Words): Record<string, string> => {
      const out: Record<string, string> = {};
      const walk = (value: unknown, path: string): void => {
        if (typeof value === 'function') out[path] = String(value('Ana', 2));
        else if (typeof value === 'string') out[path] = value;
        else
          Object.entries(value as object).forEach(([key, inner]) => walk(inner, `${path}.${key}`));
      };
      walk(words, 'words');
      return out;
    };
    /** Words that are the same in both languages. */
    // The media types that are called the same: "Anime", "Manga", and "Series" (many of them).
    // YouTube's vertical videos are "Shorts" in Spanish too, as YouTube calls them.
    const SAME = new Set<string>(['Anime', 'Manga', 'Series', 'Shorts']);

    describe('when compared with English', () => {
      it('should have every word, each one in Spanish (website-language.md W-D8)', () => {
        const english = said(en);
        const spanish = said(es);
        const same = Object.keys(english).filter(
          (path) => spanish[path] === english[path] && !SAME.has(english[path]!),
        );

        expect([Object.keys(spanish), same]).toEqual([Object.keys(english), []]);
      });
    });
  });
});
