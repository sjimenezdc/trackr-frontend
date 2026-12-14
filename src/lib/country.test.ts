import {
  allCountries,
  chooseCountry,
  countryFromLanguages,
  countryName,
  isCountry,
  readCountry,
  saveCountry,
} from './country';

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

  describe('isCountry', () => {
    describe.each(['ES', 'US', 'JP', 'GB'])('when the code is %s', (code) => {
      it('should be true', () => {
        expect(isCountry(code)).toBe(true);
      });
    });

    describe.each(['es', 'ESP', '', 'ZZ', 'XA', 'QO', 'EU', 'UN', 'AA', '1A'])(
      'when the code is "%s"',
      (code) => {
        it('should be false', () => {
          expect(isCountry(code)).toBe(false);
        });
      },
    );
  });

  describe('countryName', () => {
    describe.each([
      ['ES', 'Spain'],
      ['US', 'United States'],
      ['??', '??'],
    ])('when the code is %s', (code, name) => {
      it(`should return ${name}`, () => {
        expect(countryName(code)).toBe(name);
      });
    });

    describe.each([
      ['ES', 'es', 'España'],
      ['US', 'es', 'Estados Unidos'],
      ['??', 'es', '??'],
      ['ES', 'en', 'Spain'],
    ])('when the code is %s and the language %s', (code, language, name) => {
      it(`should return ${name}`, () => {
        expect(countryName(code, language)).toBe(name);
      });
    });
  });

  describe('chooseCountry', () => {
    describe.each([
      ['GB', ['es-ES'], 'GB'],
      [null, ['es-ES'], 'ES'],
      ['es', ['es-ES'], 'ES'],
      ['ZZ', ['es-ES'], 'ES'],
      [null, ['es'], 'US'],
      [null, [], 'US'],
    ])('when %j was stored and the languages are %j', (stored, languages, country) => {
      it(`should return ${country}`, () => {
        expect(chooseCountry(stored, languages)).toBe(country);
      });
    });
  });

  describe('readCountry', () => {
    describe('when one is stored', () => {
      it('should return it', () => {
        const storage = { getItem: vi.fn(() => 'GB') };

        expect(readCountry(storage)).toBe('GB');
        expect(storage.getItem).toHaveBeenCalledWith('trackr-country');
      });
    });

    describe('when storage is blocked', () => {
      it('should return null', () => {
        const storage = {
          getItem: () => {
            throw new DOMException('blocked', 'SecurityError');
          },
        };

        expect(readCountry(storage)).toBeNull();
      });
    });
  });

  describe('saveCountry', () => {
    describe('when storage works', () => {
      it('should store it', () => {
        const storage = { setItem: vi.fn() };

        saveCountry(storage, 'GB');

        expect(storage.setItem).toHaveBeenCalledWith('trackr-country', 'GB');
      });
    });

    describe('when storage is full', () => {
      it('should not throw', () => {
        const storage = {
          setItem: () => {
            throw new DOMException('full', 'QuotaExceededError');
          },
        };

        expect(() => saveCountry(storage, 'GB')).not.toThrow();
      });
    });
  });

  describe('allCountries', () => {
    describe('when asked', () => {
      it('should return every country the browser knows, and nothing that is not one', () => {
        const countries = allCountries();

        expect(countries).toEqual(expect.arrayContaining(['ES', 'GB', 'JP', 'US']));
        expect(countries).not.toContain('ZZ');
        expect(countries).not.toContain('EU');
        expect(countries.length).toBeGreaterThan(200);
      });
    });
  });
});
