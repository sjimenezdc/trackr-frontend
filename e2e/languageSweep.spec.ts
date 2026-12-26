import type { Page } from '@playwright/test';
import { en } from '../src/lib/words/en';
import { es } from '../src/lib/words/es';
import {
  BOOK,
  DETAIL,
  FILM,
  IMPORT_IDS,
  expect,
  fakeGoogle,
  haveSession,
  importsForScreens,
  test,
  TITLES,
} from './fixtures';

/**
 * W-D8's sweep (website-language.md): every page in Spanish, signed out and signed in, with no English
 * of the website's own left. What the API sends (names, synopses, genres) is left out: it is marked with
 * its own `lang`, or is the fake API's English.
 */

/** Words the same in both languages, as in the words' unit test, and names. */
const SAME = new Set([
  'Anime',
  'Manga',
  'Series',
  'Shorts',
  'Trackr',
  'TMDB',
  'JustWatch',
  'YouTube',
]);
/**
 * The fake API's English that isn't marked with a language: a long name, a season's own name, and the
 * playing video's name in the player's title ("Tráiler: Final Season Trailer").
 */
const API_TEXT = ['A name that goes on and on', 'Season 1', 'Final Season Trailer'];
/** A value the functions are called with, to find their fixed parts. */
const MARK = '\u0000';

/** Every fixed piece of text in these words: strings, and the parts of functions between values. */
function piecesOf(words: unknown): string[] {
  if (typeof words === 'string') return [words];
  if (typeof words === 'function') {
    const values = Array.from({ length: words.length }, () => MARK);
    return String((words as (...values: string[]) => unknown)(...values)).split(MARK);
  }
  if (words && typeof words === 'object') return Object.values(words).flatMap(piecesOf);
  return [];
}

const spanish = new Set(piecesOf(es).map((piece) => piece.trim()));
/** Every word of the Spanish ones: "en" is English's code, and a Spanish word. */
const spanishWords = new Set([...spanish].flatMap((piece) => piece.match(/\p{L}+/gu) ?? []));
/** The English to look for: more than one letter, not also Spanish. */
const ENGLISH = [
  ...new Set(
    piecesOf(en)
      .map((piece) => piece.trim())
      .filter(
        (piece) =>
          /\p{L}{2}/u.test(piece) &&
          !spanish.has(piece) &&
          !SAME.has(piece) &&
          !spanishWords.has(piece),
      ),
  ),
];

/** The website's own text on the page: text, names given to elements, and the tab's title. */
async function textOf(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    // The API's text is marked with its language; only the page's own is the website's.
    const own = (element: Element | null) =>
      !element?.closest('[lang]:not(html)') ||
      element.closest('[lang]:not(html)')?.getAttribute('lang')?.startsWith('es');
    const texts = [document.title];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (own(node.parentElement) && node.textContent?.trim()) texts.push(node.textContent.trim());
    }
    for (const element of document.body.querySelectorAll(
      '[aria-label], [title], [placeholder], [alt]',
    )) {
      if (!own(element)) continue;
      for (const name of ['aria-label', 'title', 'placeholder', 'alt']) {
        const value = element.getAttribute(name);
        if (value) texts.push(value);
      }
    }
    return texts;
  });
}

/** The English pieces found in these texts, as whole words, each with the text it is in. */
function englishIn(texts: string[]): string[] {
  return ENGLISH.flatMap((piece) => {
    const escaped = piece.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const whole = new RegExp(`(^|[^\\p{L}])${escaped}($|[^\\p{L}])`, 'u');
    return texts
      .filter((text) => whole.test(API_TEXT.reduce((rest, api) => rest.replaceAll(api, ''), text)))
      .map((text) => `${piece} in "${text}"`);
  });
}

const PAGES = [
  '/',
  '/feed',
  '/discover',
  '/library',
  // Not an English word: the query is in the tab's title.
  '/search?q=breaking',
  `/title/${FILM.id}`,
  `/title/${DETAIL.id}`,
  `/title/${BOOK.id}`,
  '/services',
  '/library/import',
  '/nowhere',
];

/** The import pages, with an import of each state made before. */
const IMPORT_PAGES = [
  '/library/import',
  '/library/import?source=tvtime',
  '/library/import?source=showly',
  `/library/import/${IMPORT_IDS.matching}`,
  `/library/import/${IMPORT_IDS.ready}`,
  `/library/import/${IMPORT_IDS.applied}`,
];

/** Opens the page and waits until it has loaded: no skeleton or "Cargando…" left. */
async function visit(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await expect(page.locator('[data-testid$="skeleton"], [aria-busy="true"]')).toHaveCount(0);
  await page.waitForLoadState('networkidle');
}

test.describe('Language sweep', () => {
  test.describe('when signed out, in a Spanish browser', () => {
    // Playwright's WebKit doesn't turn the locale into the header, so it is set as a browser would.
    test.use({ locale: 'es-ES', extraHTTPHeaders: { 'accept-language': 'es-ES,es;q=0.9' } });

    for (const path of PAGES) {
      test(`should leave no English on ${path}`, async ({ page }) => {
        await visit(page, path);

        expect(englishIn(await textOf(page))).toEqual([]);
      });
    }
  });

  test.describe('when signed in, and Español is chosen', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto('/');
      await page.getByRole('button', { name: /^Account of/ }).click();
      await page
        .getByRole('group', { name: 'Language' })
        .getByRole('radio', { name: 'Español' })
        .click();
      await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    });

    for (const path of [...PAGES, '/library?status=in_progress']) {
      test(`should leave no English on ${path}`, async ({ page }) => {
        await visit(page, path);

        expect(englishIn(await textOf(page))).toEqual([]);
      });
    }

    for (const path of IMPORT_PAGES) {
      test(`should leave no English on ${path}, with imports made`, async ({ page, api }) => {
        api.imports = importsForScreens();
        await visit(page, path);

        expect(englishIn(await textOf(page))).toEqual([]);
      });
    }

    test('should leave no English when an import is to be deleted', async ({ page, api }) => {
      api.imports = importsForScreens();
      await visit(page, '/library/import');
      await page.getByRole('button', { name: /^Eliminar TV Time · / }).click();
      await page.getByText(/^¿Eliminar esta importación\?/).waitFor();

      expect(englishIn(await textOf(page))).toEqual([]);
    });

    test("should leave no English in the search for a row's title", async ({ page, api }) => {
      api.imports = importsForScreens();
      api.titles = TITLES;
      await visit(page, `/library/import/${IMPORT_IDS.ready}`);
      await page.getByRole('button', { name: 'Buscarlo' }).click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: /^Elegir: / })
        .first()
        .waitFor();

      expect(englishIn(await textOf(page))).toEqual([]);
    });

    test('should leave no English once an import is added', async ({ page, api }) => {
      api.imports = importsForScreens();
      await visit(page, `/library/import/${IMPORT_IDS.ready}`);
      await page.getByRole('button', { name: /^Añadir \d+ títulos?$/ }).click();
      await page.getByRole('link', { name: 'Ver tu biblioteca' }).waitFor();

      expect(englishIn(await textOf(page))).toEqual([]);
    });

    test('should leave no English in the trailer sheet', async ({ page }) => {
      await visit(page, `/title/${DETAIL.id}`);
      await page.getByRole('button', { name: 'Tráiler 6 vídeos' }).click();
      const sheet = page.getByRole('dialog', { name: 'Breaking Bad' });
      await sheet.getByText('Más vídeos · 2').click();

      await expect(sheet.getByRole('heading', { level: 3 })).toHaveText([
        'Tráileres · 2',
        'Shorts · 2',
      ]);
      await expect(sheet.getByRole('button', { name: /^Final Season Trailer/ })).toHaveText(
        'Final Season Trailer Tráiler · jul 2013 · inglés Reproduciendo',
      );
      expect(englishIn(await textOf(page))).toEqual([]);
    });

    test("should leave no English when an episode can't be saved", async ({ page, api }) => {
      await visit(page, `/title/${DETAIL.id}`);
      api.failWith = 500;
      await page.getByRole('checkbox', { name: /^Visto: .*, episodio 1$/ }).click();
      await page
        .getByRole('region', { name: 'Temporadas' })
        .getByRole('button', { name: 'Reintentar' })
        .waitFor();

      expect(englishIn(await textOf(page))).toEqual([]);
    });
  });
});
