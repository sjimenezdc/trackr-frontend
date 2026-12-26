import { collectErrors, expect, fakeGoogle, haveSession, test, TITLES } from './fixtures';
import { storedList, type StoredList } from './fakeLists';

test.describe('Lists', () => {
  let errors: string[];
  let best: StoredList;

  test.beforeEach(async ({ page, api }) => {
    errors = collectErrors(page);
    best = { ...storedList('Best of 2025', TITLES.slice(0, 3)), ranked: true };
    api.lists.lists = [
      storedList('Comfort rewatches', TITLES.slice(3, 4), '2026-11-01T10:00:00.000Z'),
      best,
    ];
    await fakeGoogle(page);
    await haveSession(page, api);
  });

  test.afterEach(() => {
    expect(errors).toEqual([]);
  });

  test.describe('when Home is open', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/');
    });

    test('should show the lists, the last changed first, then New list', async ({ page }) => {
      const row = page.getByRole('region', { name: 'Your lists' });

      await expect(row.getByRole('link')).toHaveText([
        'See all',
        'Best of 2025Only you · 3 titles',
        'Comfort rewatchesOnly you · 1 title',
        '+New list',
      ]);
    });

    test.describe('when a list is clicked', () => {
      test.beforeEach(async ({ page }) => {
        await page.getByRole('link', { name: /^Best of 2025/ }).click();
      });

      test('should open it', async ({ page }) => {
        await expect(page).toHaveURL(`/lists/${best.id}`);
      });
    });

    test.describe('when See all is clicked', () => {
      test.beforeEach(async ({ page }) => {
        await page.getByRole('link', { name: 'See all your lists' }).click();
      });

      test('should open every list', async ({ page }) => {
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lists');
        await expect(page.getByRole('main').getByRole('link', { name: /titles?$/ })).toHaveText([
          'Best of 2025Only you · 3 titles',
          'Comfort rewatchesOnly you · 1 title',
        ]);
      });
    });
  });
});
