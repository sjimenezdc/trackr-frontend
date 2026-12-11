import { languageName, readCatalogLanguages } from './catalogLanguages';

describe('catalogLanguages', () => {
  describe('readCatalogLanguages', () => {
    describe.each([
      ['a list', 'en-US,es-ES', ['en-US', 'es-ES']],
      ['spaces and blanks', ' en-US , , es-ES ', ['en-US', 'es-ES']],
      ['a repeat in another case', 'en-US,es-ES,EN-us', ['en-US', 'es-ES']],
      ['nothing', undefined, ['en-US']],
      ['only blanks', ' , ', ['en-US']],
    ])('when given %s', (_label, value, expected) => {
      it(`should return ${expected.join(', ')}`, () => {
        expect(readCatalogLanguages(value)).toEqual(expected);
      });
    });
  });

  describe('languageName', () => {
    describe.each([
      ['en-US', ['en-US', 'es-ES'], 'English'],
      ['es-ES', ['en-US', 'es-ES'], 'Español'],
      ['es-ES', ['en-US', 'es-ES', 'es-MX'], 'Español (España)'],
      ['es-MX', ['en-US', 'es-ES', 'es-MX'], 'Español (México)'],
    ])('when the language is %s among %j', (language, languages, expected) => {
      it(`should be named ${expected}`, () => {
        expect(languageName(language, languages)).toBe(expected);
      });
    });

    describe('when the tag is not a language tag', () => {
      it('should return the tag', () => {
        expect(languageName('not a tag', ['not a tag'])).toBe('not a tag');
      });
    });
  });
});
