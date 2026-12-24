import type { Page } from '@playwright/test';
import { collectErrors, DISCOVER, expect, fakeGoogle, haveSession, test } from './fixtures';

const section = (page: Page, name: string | RegExp) => page.getByRole('region', { name });
const SERVICES = /^Recent on your services in /;

test.describe('Discover', () => {
  let errors: string[];

  test.beforeEach(({ page }) => {
    errors = collectErrors(page);
  });

  test.describe('when nobody is signed in', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/');
      await page.getByRole('navigation').first().getByRole('link', { name: 'Discover' }).click();
    });

    test('should show the trending rows, and no row of services', async ({ page, api }) => {
      await expect(page.getByRole('heading', { level: 1, name: 'Discover' })).toBeVisible();
      await expect(page.getByRole('heading', { level: 2 })).toHaveText([
        'Trending films and series',
        'Trending books',
      ]);
      await expect(section(page, 'Trending films and series').getByRole('listitem')).toHaveCount(
        DISCOVER.trending.length,
      );
      await expect(section(page, 'Trending books').getByRole('listitem').first()).toContainText(
        'Title 2',
      );
      expect(api.requests.filter((path) => path.includes('discover'))).toEqual(['/v1/discover']);
      expect(errors).toEqual([]);
    });

    test('should open a title from its cover', async ({ page }) => {
      await section(page, 'Trending books').getByRole('link').first().click();

      await expect(page).toHaveURL(/\/title\//);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    });
  });

  test.describe('when signed in without services', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto('/discover');
    });

    test('should offer to choose them, and go there', async ({ page, api }) => {
      await page.getByRole('link', { name: 'Choose your services' }).click();

      await expect(page).toHaveURL(/\/services$/);
      expect(
        api.requests
          .filter((path) => path.includes('discover'))
          .every((path) => /^\/v1\/me\/discover\?country=[A-Z]{2}$/.test(path)),
      ).toBe(true);
      expect(errors).toEqual([]);
    });
  });

  test.describe('when signed in with services', () => {
    test.beforeEach(async ({ page, api }) => {
      api.myServices = [8];
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto('/discover');
    });

    test('should show what is recent on them first, and credit JustWatch', async ({ page }) => {
      await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText(SERVICES);
      await expect(section(page, SERVICES).getByRole('listitem')).toHaveCount(
        DISCOVER.services.length,
      );
      await expect(
        page.getByRole('link', { name: 'JustWatch (opens in a new tab)' }),
      ).toHaveAttribute('href', 'https://www.justwatch.com');
      expect(errors).toEqual([]);
    });
  });
});
