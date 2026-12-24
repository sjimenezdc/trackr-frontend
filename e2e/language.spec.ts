import type { Page } from '@playwright/test';
import {
  BOOK,
  BOOK_ARTICLE_IN_SPANISH,
  BOOK_IN_SPANISH,
  BOOK_SYNOPSIS_IN_SPANISH,
  DETAIL,
  expect,
  fakeGoogle,
  haveSession,
  test,
} from './fixtures';

const heading = (page: Page) => page.getByRole('heading', { level: 1 });
// The menu is in the website's language, which follows the choice (website-language.md W1).
const openMenu = (page: Page) =>
  page.getByRole('button', { name: /^(Account of|Cuenta de)/ }).click();
const choice = (page: Page, name: string) =>
  page.getByRole('group', { name: /^(Language|Idioma)$/ }).getByRole('radio', { name });
const tabs = (page: Page) => page.getByRole('navigation').first().getByRole('link');

test.describe('Language of titles', () => {
  test.describe('when signed in, on a title', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto(`/title/${BOOK.id}`);
      await expect(heading(page)).toHaveText(BOOK.name);
      await openMenu(page);
    });

    test('should offer each language, named in itself, with the account’s chosen', async ({
      page,
    }) => {
      await expect(choice(page, 'English')).toBeChecked();
      await expect(choice(page, 'Español')).not.toBeChecked();
    });

    test('should show the title in Spanish when Español is chosen, and keep it', async ({
      page,
      api,
    }) => {
      await choice(page, 'Español').click();

      await expect(heading(page)).toHaveText(BOOK_IN_SPANISH);
      await expect(heading(page)).toHaveAttribute('lang', 'es-ES');
      expect(api.language).toBe('es-ES');
      await page.reload();
      await expect(heading(page)).toHaveText(BOOK_IN_SPANISH);
    });

    test('should show it in English again when English is chosen', async ({ page }) => {
      await choice(page, 'Español').click();
      await expect(heading(page)).toHaveText(BOOK_IN_SPANISH);

      await choice(page, 'English').click();

      await expect(heading(page)).toHaveText(BOOK.name);
      await expect(heading(page)).toHaveAttribute('lang', 'en-US');
    });

    test('should change the words and the title together, and back', async ({ page }) => {
      await choice(page, 'Español').click();

      await expect(heading(page)).toHaveText(BOOK_IN_SPANISH);
      await expect(tabs(page)).toHaveText(['Inicio', 'Novedades', 'Biblioteca', 'Descubrir']);
      await expect(page.getByRole('group', { name: 'Idioma' })).toBeVisible();

      await choice(page, 'English').click();

      await expect(heading(page)).toHaveText(BOOK.name);
      await expect(tabs(page)).toHaveText(['Home', 'Feed', 'Library', 'Discover']);
      await expect(page.getByRole('group', { name: 'Language' })).toBeVisible();
    });

    test('should ask in the account’s language, whatever the browser’s', async ({ page, api }) => {
      await choice(page, 'Español').click();
      await expect(heading(page)).toHaveText(BOOK_IN_SPANISH);

      // The title itself, not what is asked about it after (its adaptations).
      const title = `/v1/titles/${BOOK.id} `;
      expect(api.languages.filter((line) => line.startsWith(title)).pop()).toBe(`${title}es-ES`);
    });
  });

  test.describe('when signed in, on search results', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto('/search?q=title');
      await expect(page.getByRole('link', { name: /^Title 0\b/ })).toBeVisible();
      await openMenu(page);
    });

    test('should search again in Spanish when Español is chosen', async ({ page }) => {
      await choice(page, 'Español').click();

      await expect(page.getByRole('link', { name: /^Título 0\b/ })).toHaveAttribute(
        'lang',
        'es-ES',
      );
    });
  });

  test.describe('when signed out, in a Spanish browser', () => {
    // Playwright's WebKit doesn't turn the locale into the header, so it is set as a browser would.
    test.use({ locale: 'es-ES', extraHTTPHeaders: { 'accept-language': 'es-ES,es;q=0.9' } });

    test('should show the title in Spanish', async ({ page }) => {
      await page.goto(`/title/${BOOK.id}`);

      await expect(heading(page)).toHaveText(BOOK_IN_SPANISH);
      await expect(heading(page)).toHaveAttribute('lang', 'es-ES');
    });

    test("should show a book's synopsis in Spanish, credited to Wikipedia", async ({ page }) => {
      await page.goto(`/title/${BOOK.id}`);
      const synopsis = page.getByRole('region', { name: 'Sinopsis' });

      await expect(synopsis.getByText(BOOK_SYNOPSIS_IN_SPANISH)).toHaveAttribute('lang', 'es-ES');
      await expect(synopsis.getByText(/^De\s+Wikipedia/)).toBeVisible();
      await expect(synopsis.getByRole('link', { name: /^Wikipedia/ })).toHaveAttribute(
        'href',
        BOOK_ARTICLE_IN_SPANISH,
      );
    });

    test("should show the website's own words in Spanish, and say so on the page", async ({
      page,
    }) => {
      await page.goto('/');

      await expect(tabs(page)).toHaveText(['Inicio', 'Novedades', 'Biblioteca', 'Descubrir']);
      await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    });

    test('should search in Spanish', async ({ page }) => {
      await page.goto('/search?q=title');

      await expect(page.getByRole('status')).toHaveText('20 títulos');
      await page.getByRole('radio', { name: 'Películas' }).click();
      await expect(page).toHaveURL('/search?q=title&type=movie');
      await expect(page.getByRole('searchbox', { name: 'Buscar títulos' })).toHaveValue('title');
    });

    test("should show a series' seasons and facts in Spanish", async ({ page }) => {
      await page.goto(`/title/${DETAIL.id}`);
      await page.getByRole('tab', { name: 'T2, Temporada 2' }).click();

      await expect(page.getByRole('heading', { level: 2, name: 'Temporadas' })).toBeVisible();
      await expect(page.getByRole('heading', { level: 3, name: 'Temporada 2' })).toBeVisible();
      await expect(page.getByText('13 episodios')).toBeVisible();
      await expect(page.getByRole('list', { name: 'Géneros' })).toBeVisible();
      await expect(page.getByText(/^Valoración de 8,6 sobre 10/)).toBeAttached();
    });

    test('should say in Spanish that a page is not found', async ({ page }) => {
      await page.goto('/nowhere');

      await expect(
        page.getByRole('heading', { level: 1, name: 'Página no encontrada' }),
      ).toBeVisible();
      await expect(page.getByRole('link', { name: 'Ir a Inicio' })).toBeVisible();
    });

    test('should say in Spanish that a title is not found', async ({ page, api }) => {
      api.failWith = 404;
      await page.goto(`/title/${DETAIL.id}`);

      await expect(
        page.getByRole('heading', { level: 1, name: 'Título no encontrado' }),
      ).toBeVisible();
      await expect(
        page.getByText('Trackr no tiene ningún título en esta dirección.'),
      ).toBeVisible();
    });

    test('should show Home in Spanish', async ({ page }) => {
      await page.goto('/');

      // Signed out, Home has no Feed (feed.md N-D13).
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Continuar']);
      await expect(page.getByText(/^Inicia sesión para ver las series/)).toBeVisible();
    });
  });

  test.describe('when signed in, and Español is chosen', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto('/');
      await expect(tabs(page)).toHaveText(['Home', 'Feed', 'Library', 'Discover']);
      await openMenu(page);
      await choice(page, 'Español').click();
    });

    test("should show the website's own words in Spanish, without a reload", async ({ page }) => {
      await expect(tabs(page)).toHaveText(['Inicio', 'Novedades', 'Biblioteca', 'Descubrir']);
      await expect(page.locator('html')).toHaveAttribute('lang', 'es');
      await expect(choice(page, 'English')).toBeVisible();
    });

    test('should show My services in Spanish', async ({ page }) => {
      await expect(tabs(page)).toHaveText(['Inicio', 'Novedades', 'Biblioteca', 'Descubrir']);

      await page.getByRole('link', { name: 'Mis servicios' }).click();

      await expect(page.getByRole('heading', { level: 1, name: 'Mis servicios' })).toBeVisible();
      await expect(page.getByRole('list', { name: 'Servicios en Estados Unidos' })).toBeVisible();
    });

    test('should add a book to the list in Spanish, with where it is', async ({ page }) => {
      await expect(tabs(page)).toHaveText(['Inicio', 'Novedades', 'Biblioteca', 'Descubrir']);
      await page.goto(`/title/${BOOK.id}`);
      await expect(
        page.getByRole('region', { name: 'Aún no está en tu biblioteca' }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { level: 2, name: 'Sinopsis' })).toBeVisible();

      await page.getByRole('button', { name: 'Empezar a leer' }).click();

      await expect(page.getByRole('combobox', { name: 'Estado' })).toHaveValue('in_progress');
      await expect(page.getByRole('combobox', { name: 'Estado' })).toContainText('En curso');
      await expect(page.getByRole('region', { name: 'En tu biblioteca' })).toBeVisible();
    });

    test('should show where to watch a series in Spanish', async ({ page }) => {
      await expect(tabs(page)).toHaveText(['Inicio', 'Novedades', 'Biblioteca', 'Descubrir']);

      await page.goto(`/title/${DETAIL.id}`);

      await expect(page.getByRole('region', { name: 'Dónde ver' })).toBeVisible();
      await expect(page.getByRole('combobox', { name: 'País' })).toHaveValue('US');
    });

    test('should show the Library in Spanish', async ({ page }) => {
      await expect(tabs(page)).toHaveText(['Inicio', 'Novedades', 'Biblioteca', 'Descubrir']);

      await tabs(page).filter({ hasText: 'Biblioteca' }).click();

      await expect(page.getByRole('heading', { level: 1, name: 'Biblioteca' })).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Estados' })).toBeVisible();
      await expect(page.getByRole('link', { name: /^Ver todo / }).first()).toBeVisible();
    });

    test('should go back to English when English is chosen', async ({ page }) => {
      await expect(tabs(page)).toHaveText(['Inicio', 'Novedades', 'Biblioteca', 'Descubrir']);

      await choice(page, 'English').click();

      await expect(tabs(page)).toHaveText(['Home', 'Feed', 'Library', 'Discover']);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    });
  });
});
