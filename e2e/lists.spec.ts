import type { Page } from '@playwright/test';
import { collectErrors, DETAIL, expect, fakeGoogle, haveSession, test, TITLES } from './fixtures';
import { storedList, type StoredList } from './fakeLists';

/** The titles of the list open, by name, in order. */
const titleLinks = (page: Page) =>
  page
    .getByRole('main')
    .getByRole('listitem')
    .getByRole('link', { name: /^Title \d+/ });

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

      test('should open it, its titles in order', async ({ page }) => {
        await expect(page).toHaveURL(`/lists/${best.id}`);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Best of 2025');
        await expect(titleLinks(page)).toHaveCount(3);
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

  test.describe('when a list is open', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/lists/${best.id}`);
      await expect(titleLinks(page)).toHaveCount(3);
    });

    test.describe('when a title is removed from its menu', () => {
      test.beforeEach(async ({ page }) => {
        await page.getByRole('button', { name: `More for ${TITLES[1]!.name}` }).click();
        await page.getByRole('button', { name: 'Remove from list' }).click();
      });

      test('should take it out, here and in the list, offering Undo', async ({ page, api }) => {
        await expect(page.getByRole('status').filter({ hasText: 'Removed' })).toContainText(
          `Removed ${TITLES[1]!.name}.`,
        );
        await expect(titleLinks(page)).toHaveCount(2);
        await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused();
        expect(api.lists.lists[1]?.items.map((item) => item.title.id)).toEqual([
          TITLES[0]!.id,
          TITLES[2]!.id,
        ]);
      });

      test.describe('when Undo is pressed', () => {
        test.beforeEach(async ({ page }) => {
          await page.getByRole('button', { name: 'Undo' }).click();
        });

        test('should put it back where it was', async ({ page, api }) => {
          await expect(titleLinks(page)).toHaveCount(3);
          await expect(titleLinks(page).nth(1)).toContainText(TITLES[1]!.name);
          expect(api.lists.lists[1]?.items.map((item) => item.title.id)).toEqual([
            TITLES[0]!.id,
            TITLES[1]!.id,
            TITLES[2]!.id,
          ]);
        });
      });
    });

    test.describe('when the list doesn’t exist', () => {
      test.beforeEach(async ({ page }) => {
        await page.goto('/lists/00000000-0000-4000-8000-00000000dead');
      });

      test('should show the not-found page', async ({ page }) => {
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
        // The browser logs the API's 404, which is the answer expected: nothing else.
        expect(errors.splice(0)).toEqual([expect.stringMatching(/status of 404/)]);
      });
    });
  });

  test.describe('when a list is made from all lists', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/lists');
      await page.getByRole('main').getByRole('link', { name: 'New list' }).click();
      await page.getByRole('textbox', { name: 'Name' }).fill('Comfort rewatches 2');
      await page.getByRole('radio', { name: /^Anyone with the link/ }).check();
      await page.getByRole('button', { name: 'Create list' }).click();
    });

    test('should open it, saved', async ({ page, api }) => {
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Comfort rewatches 2');
      await expect(page.getByText('Nothing here yet.')).toBeVisible();
      expect(api.lists.lists.map(({ name, visibility }) => `${name} ${visibility}`)).toContain(
        'Comfort rewatches 2 link',
      );
    });

    test.describe('when Back is pressed', () => {
      test.beforeEach(async ({ page }) => {
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Comfort rewatches 2');
        await page.goBack();
      });

      test('should go to all lists, not to the form', async ({ page }) => {
        await expect(page).toHaveURL('/lists');
      });
    });
  });

  test.describe('when a list is renamed', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/lists/${best.id}`);
      await page.getByRole('link', { name: 'Edit list' }).click();
      await page.getByRole('textbox', { name: 'Name' }).fill('Best of the year');
      await page.getByRole('button', { name: 'Save' }).click();
    });

    test('should go back to it, with its new name', async ({ page, api }) => {
      await expect(page).toHaveURL(`/lists/${best.id}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Best of the year');
      expect(api.lists.lists.find(({ id }) => id === best.id)?.name).toBe('Best of the year');
    });
  });

  test.describe('when a list is deleted', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/lists/${best.id}/edit`);
      await page.getByRole('button', { name: 'Delete list' }).click();
      await expect(page.getByRole('dialog', { name: 'Delete Best of 2025?' })).toBeVisible();
      await page.getByRole('button', { name: 'Delete', exact: true }).click();
    });

    test('should open all lists, without it', async ({ page, api }) => {
      await expect(page).toHaveURL('/lists');
      await expect(page.getByRole('main').getByRole('link', { name: /titles?$/ })).toHaveText([
        'Comfort rewatchesOnly you · 1 title',
      ]);
      expect(api.lists.lists.map(({ name }) => name)).toEqual(['Comfort rewatches']);
    });
  });

  test.describe('when a title is added from its page as #1 with a note', () => {
    test.beforeEach(async ({ page }) => {
      // Breaking Bad is Title 0: out of the list first.
      best.items.shift();
      await page.goto(`/title/${DETAIL.id}`);
      await page.getByRole('button', { name: 'Add to list' }).click();
      // Named after the title, then after the list picked.
      const sheet = page.getByRole('dialog');
      await expect(sheet).toHaveAccessibleName('Add Breaking Bad to a list');
      await sheet.getByRole('button', { name: /^Best of 2025/ }).click();
      await expect(sheet).toHaveAccessibleName('Add to Best of 2025');
      await sheet.getByRole('radio', { name: '#1' }).check();
      await sheet.getByRole('textbox', { name: /^Note/ }).fill('Start here.');
      await sheet.getByRole('button', { name: 'Add', exact: true }).click();
    });

    test('should say so, and the list should show it first with its note', async ({ page }) => {
      await expect(page.getByRole('status').filter({ hasText: 'Added' })).toHaveText(
        'Added to Best of 2025 as #1. Open list',
      );
      await page.getByRole('link', { name: 'Open list' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Best of 2025');
      await expect(titleLinks(page).first()).toHaveAttribute('href', `/title/${DETAIL.id}`);
      await expect(titleLinks(page).first()).toContainText('Start here.');
    });
  });

  test.describe('when a list is built from search and reordered', () => {
    let empty: StoredList;

    test.beforeEach(async ({ page, api }) => {
      empty = storedList('Desert planets', [], '2026-10-01T10:00:00.000Z');
      api.lists.lists.push(empty);
      await page.goto(`/lists/${empty.id}`);
      await page
        .getByRole('main')
        .getByRole('button', { name: 'Add', exact: true })
        .first()
        .click();
      const sheet = page.getByRole('dialog', { name: 'Add to Desert planets' });
      await sheet.getByRole('searchbox').fill('title');
      await sheet.getByRole('searchbox').press('Enter');
      for (const [index, title] of TITLES.slice(4, 7).entries()) {
        await sheet.getByRole('button', { name: `Add ${title.name}` }).click();
        await expect(sheet.getByText(`In the list · #${index + 1}`)).toBeVisible();
      }
      await sheet.getByRole('button', { name: 'Close' }).click();
      await page.getByRole('button', { name: 'Reorder' }).click();
      await page.getByRole('combobox', { name: `Move ${TITLES[6]!.name} to` }).selectOption('#1');
      await expect(page.getByRole('status').filter({ hasText: 'Moved' })).toHaveText(
        'Moved to 1 of 3.',
      );
      await page.getByRole('button', { name: `Move ${TITLES[4]!.name} down` }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Moved' })).toHaveText(
        'Moved to 3 of 3.',
      );
    });

    test('should keep the titles in the new order', async ({ page, api }) => {
      const order = [TITLES[6]!, TITLES[5]!, TITLES[4]!];
      expect(
        api.lists.lists.find(({ id }) => id === empty.id)?.items.map(({ title }) => title.id),
      ).toEqual(order.map(({ id }) => id));
      await page.getByRole('button', { name: 'Reorder' }).click();
      await expect(titleLinks(page)).toHaveText(order.map(({ name }) => new RegExp(`^${name}`)));
    });
  });

  test.describe('when a list is shared, opened by its link signed out, and its link turned off', () => {
    let link: string;

    /** Who can see it, from its Edit form, saved. */
    async function setWho(page: Page, who: 'Only you' | 'Anyone with the link'): Promise<void> {
      await page.goto(`/lists/${best.id}/edit`);
      await page.getByRole('radio', { name: who }).check();
      await page.getByRole('button', { name: 'Save' }).click();
      await expect(page).toHaveURL(`/lists/${best.id}`);
    }

    test.beforeEach(async ({ page, api }) => {
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await setWho(page, 'Anyone with the link');
      // Chrome on a computer has no share sheet here: the link is copied.
      await page.getByRole('button', { name: 'Copy link' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Link' })).toHaveText('Link copied.');
      link = await page.evaluate(() => navigator.clipboard.readText());
      expect(link).toBe(
        `${new URL(page.url()).origin}/l/${api.lists.lists.find(({ id }) => id === best.id)?.shareToken}`,
      );
      await page.context().clearCookies();
      await page.goto(link);
    });

    test('should show it to anyone, read-only, kept from search engines', async ({ page }) => {
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Best of 2025');
      await expect(page.getByText(/^By Ana · changed/)).toBeVisible();
      await expect(page.getByRole('main').getByRole('link', { name: /^Title \d/ })).toHaveCount(3);
      await expect(page.getByRole('link', { name: 'Edit list' })).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Try Trackr' })).toBeVisible();
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    });

    test.describe('when its link is turned off', () => {
      test.beforeEach(async ({ page, api }) => {
        await haveSession(page, api);
        await setWho(page, 'Only you');
        await page.context().clearCookies();
        await page.goto(link);
      });

      test('should no longer open', async ({ page }) => {
        await expect(page.getByText('This list isn’t shared, or the link changed.')).toBeVisible();
        await expect(page.getByRole('heading', { level: 1, name: 'Best of 2025' })).toHaveCount(0);
        // The browser logs the API's 404, which is the answer expected: nothing else.
        expect(errors.splice(0)).toEqual([expect.stringMatching(/status of 404/)]);
      });
    });
  });
});
