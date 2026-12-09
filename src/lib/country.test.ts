import { countryFromLanguages } from './country';

describe('country', () => {
  describe('countryFromLanguages', () => {
    describe.each([
      [['es-ES', 'en-US'], 'ES'],
      [['es', 'en-GB'], 'GB'],
      [['en-US'], 'US'],
      [['zh-Hant-TW'], 'TW'],
      [['es-419', 'es-MX'], 'MX'],
      [['not a tag', 'fr-FR'], 'FR'],
      [['es', 'fr'], 'US'],
      [[], 'US'],
    ])('when the languages are %j', (languages, country) => {
      it(`should return ${country}`, () => {
        expect(countryFromLanguages(languages)).toBe(country);
      });
    });
  });
});
