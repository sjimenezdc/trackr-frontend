/** The catalogue's default language when the website lists none, as the API's. */
export const DEFAULT_LANGUAGE = 'en-US';

/**
 * The catalogue's languages, the default first, from a comma-separated list like the API's
 * CATALOG_LANGUAGES (`en-US,es-ES`). Blanks and repeats are left out; nothing listed is the default.
 */
export function readCatalogLanguages(value: string | undefined): [string, ...string[]] {
  const languages: string[] = [];
  for (const part of (value ?? '').split(',')) {
    const tag = part.trim();
    if (tag && !languages.some((known) => known.toLowerCase() === tag.toLowerCase())) {
      languages.push(tag);
    }
  }
  const [first = DEFAULT_LANGUAGE, ...rest] = languages;
  return [first, ...rest];
}

/**
 * The language's name in itself, for choosing it: "English", "Español". With the country only
 * when another listed language shares the language ("Español (España)", "Español (México)").
 * The tag itself if the browser can't name it.
 */
export function languageName(language: string, languages: readonly string[]): string {
  const primary = language.split('-')[0] ?? language;
  const shared = languages.some(
    (other) => other !== language && (other.split('-')[0] ?? other) === primary,
  );
  try {
    const name = new Intl.DisplayNames([language], {
      type: 'language',
      languageDisplay: 'standard',
    }).of(shared ? language : primary);
    return name ? capitalize(name, language) : language;
  } catch {
    return language;
  }
}

function capitalize(name: string, language: string): string {
  return name.charAt(0).toLocaleUpperCase(language) + name.slice(1);
}
