/** Where to watch is shown for this country when the browser says nothing better. */
export const DEFAULT_COUNTRY = 'US';

/**
 * The country of the first of the browser's languages that names one (`es-ES` → `ES`), as
 * `navigator.languages` gives them; else the default. A language alone (`es`) names none.
 */
export function countryFromLanguages(languages: readonly string[]): string {
  for (const language of languages) {
    try {
      const region = new Intl.Locale(language).region;
      if (region && /^[A-Z]{2}$/.test(region)) return region;
    } catch {
      // Not a language tag: the next one may be.
    }
  }
  return DEFAULT_COUNTRY;
}
