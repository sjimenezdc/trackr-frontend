import { DETAIL, collectErrors, expect, fakeGoogle, haveSession, test } from './fixtures';

const pilot = 'Watched: Season 1, episode 1';

test.describe('Completing a series (complete-series.md)', () => {
  let errors: string[];

  test.beforeEach(async ({ page, api }) => {
    errors = collectErrors(page);
    api.entries = api.entries.filter(({ title }) => title.id !== DETAIL.id);
    await fakeGoogle(page);
    await haveSession(page, api);
  });

  test.describe('when a finished series is marked as finished', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/title/${DETAIL.id}`);
      await page.getByRole('button', { name: 'Already finished? Mark as finished' }).click();
      await expect(page.getByRole('combobox', { name: 'Status' })).toHaveValue('completed');
    });

    test('should show its episodes as watched, without a reload', async ({ page }) => {
      await page.getByText('Season 1', { exact: true }).click();

      await expect(page.getByRole('checkbox', { name: pilot })).toBeChecked();
      expect(errors).toEqual([]);
    });
  });

  test.describe('when a series still airing is opened', () => {
    test.beforeEach(async ({ page, api }) => {
      api.seriesStatus = 'ongoing';
      await page.goto(`/title/${DETAIL.id}`);
      await page.getByRole('button', { name: 'Start watching' }).click();
    });

    test('should not let it be completed, saying when it can be', async ({ page }) => {
      await expect(
        page.getByRole('option', { name: 'Completed (once it has ended)' }),
      ).toBeDisabled();
      expect(errors).toEqual([]);
    });
  });

  test.describe('when a series still airing is not on the list', () => {
    test.beforeEach(async ({ page, api }) => {
      api.seriesStatus = 'ongoing';
      await page.goto(`/title/${DETAIL.id}`);
    });

    test('should say when it can be completed, in place of the button', async ({ page }) => {
      await expect(page.getByText('You can complete it once it has ended.')).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Already finished? Mark as finished' }),
      ).toBeHidden();
    });
  });
});
