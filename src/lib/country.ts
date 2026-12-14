/** Where to watch is shown for this country when the browser says nothing better. */
export const DEFAULT_COUNTRY = 'US';

/** The browser keeps the chosen country under this key. Nothing is ever sent anywhere. */
export const COUNTRY_KEY = 'trackr-country';

const REGIONS = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });

/** Codes with a name that aren't countries: private use (`XA`, `QO`), unknown, and groups. */
const NOT_COUNTRIES = /^(?:AA|Q[M-Z]|X[A-Z]|ZZ|EU|EZ|UN)$/;

/** True if `code` is a country the browser knows by its ISO 3166-1 alpha-2 code (`ES`). */
export function isCountry(code: string): boolean {
  if (!/^[A-Z]{2}$/.test(code) || NOT_COUNTRIES.test(code)) return false;
  try {
    return REGIONS.of(code) !== undefined;
  } catch {
    return false;
  }
}

const names = new Map<string, Intl.DisplayNames>([['en', REGIONS]]);

/**
 * "Spain" for `ES`, "España" when `language` is `es`; the code itself if the browser doesn't know
 * it. English when no language is given: callers in areas not yet in the words' language.
 */
export function countryName(code: string, language = 'en'): string {
  let regions = names.get(language);
  if (!regions) {
    regions = new Intl.DisplayNames([language], { type: 'region', fallback: 'none' });
    names.set(language, regions);
  }
  try {
    return regions.of(code) ?? code;
  } catch {
    return code;
  }
}

/**
 * The country of the first of the browser's languages that names one (`es-ES` → `ES`), as
 * `navigator.languages` gives them; else the default. A language alone (`es`) names none.
 */
export function countryFromLanguages(languages: readonly string[]): string {
  for (const language of languages) {
    try {
      const region = new Intl.Locale(language).region;
      if (region && isCountry(region)) return region;
    } catch {
      // Not a language tag: the next one may be.
    }
  }
  return DEFAULT_COUNTRY;
}

/** The country chosen in this browser (P6), if it is one; else the browser's languages decide. */
export function chooseCountry(stored: string | null, languages: readonly string[]): string {
  return stored !== null && isCountry(stored) ? stored : countryFromLanguages(languages);
}

/** The country chosen in this browser, as stored. Null if none, or storage is blocked. */
export function readCountry(storage: Pick<Storage, 'getItem'>): string | null {
  try {
    return storage.getItem(COUNTRY_KEY);
  } catch {
    return null;
  }
}

/** Remembers the country for the next visit. If storage is blocked, it lasts until the page closes. */
export function saveCountry(storage: Pick<Storage, 'setItem'>, code: string): void {
  try {
    storage.setItem(COUNTRY_KEY, code);
  } catch {
    // Nothing to do.
  }
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Every country the browser knows, by code. Worked out once, when first asked for. */
export function allCountries(): readonly string[] {
  every ??= [...LETTERS].flatMap((a) => [...LETTERS].map((b) => a + b)).filter(isCountry);
  return every;
}
let every: readonly string[] | undefined;
