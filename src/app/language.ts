import { setRequestLanguage } from '../api/client';
import { updateMe } from '../api/session';
import { followAccountLanguage } from '../lib/accountLanguage';
import { readCatalogLanguages } from '../lib/catalogLanguages';
import { createReloads } from '../lib/reloads';
import { resultsCache } from '../pages/search/resultsCache';
import { sessionStore } from './sessionStore';

/**
 * The catalogue's languages, the default first: the same as the API's CATALOG_LANGUAGES, kept so
 * by hand (`../backend/.context/user-language.md` L6).
 */
export const catalogLanguages = readCatalogLanguages(import.meta.env.VITE_CATALOG_LANGUAGES);

/** Each time the page must load what it shows again: the pages are keyed on it. */
export const pageReloads = createReloads();

// Signed in, the API is asked in the account's language, also on public pages; signed out, in
// the browser's. Results kept from before would be in another.
followAccountLanguage(sessionStore, (language) => {
  setRequestLanguage(language);
  resultsCache.clear();
});

/**
 * Makes `language` the account's, then shows what is on screen again in it. Throws ApiError if
 * the API refuses it or can't be reached: nothing changes then.
 */
export async function changeLanguage(language: string): Promise<void> {
  sessionStore.signIn(await updateMe(language));
  pageReloads.reload();
}
