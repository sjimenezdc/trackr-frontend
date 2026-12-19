import type { Page } from '@playwright/test';
import { collectErrors, DETAIL, expect, fakeGoogle, haveSession, test, type Api } from './fixtures';

const section = (page: Page, name: string) => page.getByRole('region', { name });

async function signIn(page: Page, api: Api) {
  await fakeGoogle(page);
  await haveSession(page, api);
}

test.describe('Feed', () => {
  test.describe('when signed in', () => {
    let errors: string[];

    test.beforeEach(async ({ page, api }) => {
      errors = collectErrors(page);
      await signIn(page, api);
      await page.goto('/');
      await page.getByRole('navigation').first().getByRole('link', { name: 'Feed' }).click();
    });

    test('should list new and coming episodes, with their days', async ({ page }) => {
      await expect(page.getByRole('heading', { level: 1, name: 'Feed' })).toBeVisible();
      const aired = section(page, 'New episodes').getByRole('listitem');
      await expect(aired).toHaveCount(2);
      await expect(aired.first()).toContainText('Breaking Bad');
      await expect(aired.first()).toContainText('S2 · E4–6');
      await expect(aired.first()).toContainText('Yesterday');
      await expect(aired.nth(1)).toContainText('Season 12 premiere · S12 · E1–121 · 120 to watch');
      const upcoming = section(page, 'Coming up').getByRole('listitem');
      await expect(upcoming.first()).toContainText('Tomorrow');
      await expect(upcoming.nth(1)).toContainText('Season 3 premiere');
      expect(errors).toEqual([]);
    });

    test("should open a series' page from its row", async ({ page }) => {
      await section(page, 'New episodes').getByRole('link', { name: 'Breaking Bad' }).click();

      await expect(page).toHaveURL(`/title/${DETAIL.id}`);
      await expect(page.getByRole('heading', { level: 1, name: 'Breaking Bad' })).toBeVisible();
    });
  });

  test.describe('when signed in, on Home', () => {
    test.beforeEach(async ({ page, api }) => {
      await signIn(page, api);
      await page.goto('/');
    });

    test('should show the first items, and open the Feed from See all', async ({ page }) => {
      const feed = section(page, 'Feed');
      await expect(feed.getByRole('listitem')).toHaveCount(4);
      await expect(feed.getByRole('listitem').first()).toContainText('Yesterday');

      await feed.getByRole('link', { name: 'See all new and coming episodes' }).click();

      await expect(page).toHaveURL('/feed');
      await expect(page.getByRole('heading', { level: 1, name: 'Feed' })).toBeVisible();
    });
  });

  test.describe('when signed out, on Home', () => {
    test.beforeEach(async ({ page }) => {
      await fakeGoogle(page);
      await page.goto('/');
    });

    test('should show no Feed section', async ({ page }) => {
      await expect(page.getByRole('region', { name: 'Continue' })).toBeVisible();
      await expect(section(page, 'Feed')).toHaveCount(0);
    });
  });

  test.describe('when signed in, with nothing new', () => {
    test.beforeEach(async ({ page, api }) => {
      api.feed = { aired: [], upcoming: [] };
      await signIn(page, api);
      await page.goto('/feed');
    });

    test('should say so', async ({ page }) => {
      await expect(page.getByText(/^Nothing new\./)).toBeVisible();
    });
  });

  test.describe('when signed in, in Spanish', () => {
    test.beforeEach(async ({ page, api }) => {
      api.language = 'es-ES';
      await signIn(page, api);
      await page.goto('/feed');
    });

    test('should say it in Spanish', async ({ page }) => {
      await expect(page.getByRole('heading', { level: 1, name: 'Novedades' })).toBeVisible();
      const aired = section(page, 'Episodios nuevos').getByRole('listitem');
      await expect(aired.first()).toContainText('T2 · E4–6');
      await expect(aired.first()).toContainText('Ayer');
      await expect(section(page, 'Próximamente').getByRole('listitem').first()).toContainText(
        'Mañana',
      );
    });
  });

  test.describe('when signed out', () => {
    test.beforeEach(async ({ page }) => {
      await fakeGoogle(page);
      await page.goto('/feed');
    });

    test('should offer to sign in, without asking for the feed', async ({ page, api }) => {
      await expect(
        page.getByText('Sign in to see new episodes of the series you track.'),
      ).toBeVisible();
      await expect(page.getByRole('main').getByRole('button', { name: 'Sign in' })).toBeVisible();
      expect(api.requests.filter((request) => request.startsWith('/v1/me/feed'))).toEqual([]);
    });
  });
});
