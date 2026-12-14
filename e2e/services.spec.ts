import type { Page } from '@playwright/test';
import { expect, fakeGoogle, FILM, haveSession, test, type Api } from './fixtures';

const services = (page: Page) => page.getByRole('list', { name: /^Services in/ });
const toggle = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name}`) });
const panel = (page: Page) => page.getByRole('region', { name: 'Where to watch' });

async function signIn(page: Page, api: Api) {
  await fakeGoogle(page);
  await haveSession(page, api);
}

test.describe('My services', () => {
  test.describe('when signed in', () => {
    test.beforeEach(async ({ page, api }) => {
      await signIn(page, api);
      await page.goto('/');
      await page.getByRole('button', { name: /^Account of/ }).click();
      await page.getByRole('link', { name: 'My services' }).click();
    });

    test("should open from the account menu, with the country's first 24", async ({ page }) => {
      await expect(page.getByRole('heading', { level: 1, name: 'My services' })).toBeVisible();
      await expect(page.locator('#account')).toBeHidden();
      await expect(services(page).getByRole('button')).toHaveCount(24);
      await expect(toggle(page, 'Netflix')).toHaveAttribute('aria-pressed', 'false');
    });

    test('should show the rest when asked', async ({ page }) => {
      await page.getByRole('button', { name: 'Show all (6 more)' }).click();

      await expect(services(page).getByRole('button')).toHaveCount(30);
    });
  });

  test.describe('when two services are chosen in Spain', () => {
    test.beforeEach(async ({ page, api }) => {
      await signIn(page, api);
      await page.goto('/services');
      await page.getByRole('combobox', { name: 'Country' }).selectOption('Spain');
      await toggle(page, 'HBO Max').click();
      await expect(toggle(page, 'HBO Max')).toHaveAttribute('aria-pressed', 'true');
      await toggle(page, 'Movistar').click();
      await expect(toggle(page, 'Movistar')).toHaveAttribute('aria-pressed', 'true');
    });

    test('should save them, and keep them after a reload', async ({ page, api }) => {
      expect(api.myServices).toEqual([1899, 149]);

      await page.reload();

      await expect(toggle(page, 'HBO Max')).toHaveAttribute('aria-pressed', 'true');
      await expect(toggle(page, 'Movistar')).toHaveAttribute('aria-pressed', 'true');
      await expect(toggle(page, 'Netflix')).toHaveAttribute('aria-pressed', 'false');
    });

    test('should start where to watch with them', async ({ page }) => {
      await page.goto(`/title/${FILM.id}`);

      await expect(
        panel(page).getByRole('link', { name: /^Watch on Movistar Plus\+ Ficción Total/ }),
      ).toBeVisible();
      await panel(page)
        .getByRole('button', { name: /more ways to watch$/ })
        .click();
      await expect(panel(page).getByRole('list', { name: 'Also yours' })).toHaveText(/HBO Max/);
      await expect(panel(page).getByRole('list', { name: 'Elsewhere' })).toHaveText(
        /Amazon Prime Video/,
      );
    });

    test('should take one away when pressed again', async ({ page, api }) => {
      await toggle(page, 'HBO Max').click();

      await expect(toggle(page, 'HBO Max')).toHaveAttribute('aria-pressed', 'false');
      expect(api.myServices).toEqual([149]);
    });
  });

  test.describe('when signed out', () => {
    test('should offer to sign in', async ({ page }) => {
      await fakeGoogle(page);
      await page.goto('/services');

      await expect(page.getByRole('button', { name: 'Sign in' }).last()).toBeVisible();
    });
  });
});
