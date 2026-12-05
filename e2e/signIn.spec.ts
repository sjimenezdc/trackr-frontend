import type { Page } from '@playwright/test';
import { DETAIL, expect, fakeGoogle, test } from './fixtures';

test.describe('Sign in', () => {
  let errors: string[];
  let authorizations: (string | undefined)[];

  test.beforeEach(async ({ page }) => {
    errors = [];
    authorizations = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/v1/me') {
        authorizations.push(request.headers()['authorization']);
      }
    });
    await fakeGoogle(page);
  });

  async function signIn(page: Page): Promise<void> {
    await page.goto('/');
    await page.getByRole('banner').getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('button', { name: 'Continue as Ana' }).click();
  }

  test.describe('when Google gives a token that Trackr accepts', () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page);
    });

    test('should show who is signed in', async ({ page }) => {
      await expect(page.getByRole('button', { name: 'Account of Ana' })).toBeVisible();
      await expect(page.getByRole('banner').getByRole('button', { name: 'Sign in' })).toHaveCount(
        0,
      );
    });

    test('should have asked Trackr with the token', async ({ page }) => {
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();

      expect(authorizations).toEqual([expect.stringMatching(/^Bearer [\w-]+\.[\w-]+\.fake$/)]);
    });

    test('should show the menu, with no error in the page', async ({ page }) => {
      await page.getByRole('button', { name: 'Account of Ana' }).click();

      await expect(page.getByText('ana@example.com')).toBeVisible();
      expect(errors).toEqual([]);
    });
  });

  test.describe('when signed in and the page is reloaded', () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page);
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
      await page.reload();
    });

    test('should sign in again without a click', async ({ page }) => {
      await expect(page.getByRole('button', { name: 'Account of Ana' })).toBeVisible();
    });
  });

  test.describe('when the user signs out', () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page);
      await page.getByRole('button', { name: 'Account of Ana' }).click();
      await page.getByRole('button', { name: 'Sign out' }).click();
    });

    test('should offer to sign in again', async ({ page }) => {
      await expect(page.getByRole('banner').getByRole('button', { name: 'Sign in' })).toBeVisible();
    });

    test('should stop Google from signing in again without asking', async ({ page }) => {
      expect(
        await page.evaluate(
          () => (window as unknown as { fakeGoogle: { disabled: number } }).fakeGoogle.disabled,
        ),
      ).toBe(1);
    });

    test.describe('when the page is reloaded', () => {
      test.beforeEach(async ({ page }) => {
        await page.reload();
        await page.getByRole('heading', { level: 1 }).waitFor();
      });

      test('should stay signed out, without asking Google', async ({ page }) => {
        await expect(
          page.getByRole('banner').getByRole('button', { name: 'Sign in' }),
        ).toBeVisible();
        expect(await page.evaluate(() => 'fakeGoogle' in window)).toBe(false);
      });
    });
  });

  test.describe('when Trackr refuses the token', () => {
    test.beforeEach(async ({ page, api }) => {
      api.failWith = 401;
      await signIn(page);
    });

    test('should say so, and stay signed out', async ({ page }) => {
      await expect(
        page.getByText("Trackr didn't accept this Google account. Try another one."),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: /Account of/ })).toHaveCount(0);
    });
  });

  test.describe("when Google's script is blocked", () => {
    test.beforeEach(async ({ page }) => {
      await page.route('https://accounts.google.com/gsi/client', (route) => route.abort());
      await page.goto('/');
      await page.getByRole('banner').getByRole('button', { name: 'Sign in' }).click();
    });

    test('should say so, and the page should keep working', async ({ page }) => {
      await expect(
        page.getByText("Google sign-in isn't available.", { exact: false }),
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await page.getByRole('link', { name: 'Search titles…' }).click();
      await expect(page).toHaveURL('/search');
    });
  });

  test.describe('when nobody ever signed in here', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/');
      await page.getByRole('heading', { level: 1 }).waitFor();
    });

    test('should not load Google', async ({ page }) => {
      expect(await page.evaluate(() => 'fakeGoogle' in window)).toBe(false);
    });
  });
});

test.describe('Continue', () => {
  test.describe('when the user signs in on Home', () => {
    test.beforeEach(async ({ page }) => {
      await fakeGoogle(page);
      await page.goto('/');
      await page
        .getByRole('region', { name: 'Continue' })
        .getByRole('button', { name: 'Sign in' })
        .click();
      await page.getByRole('button', { name: 'Continue as Ana' }).click();
    });

    test('should show the series they are watching', async ({ page }) => {
      const cards = page.getByRole('region', { name: 'Continue' }).getByRole('article');

      await expect(cards).toHaveCount(3);
      await expect(cards.first()).toContainText('S1 · E4 · Cancer Man');
    });

    test.describe('when they sign out', () => {
      test.beforeEach(async ({ page }) => {
        await page.getByRole('region', { name: 'Continue' }).getByRole('article').first().waitFor();
        await page.getByRole('button', { name: 'Account of Ana' }).click();
        await page.getByRole('button', { name: 'Sign out' }).click();
      });

      test('should remove them at once', async ({ page }) => {
        await expect(
          page.getByRole('region', { name: 'Continue' }).getByRole('article'),
        ).toHaveCount(0);
      });
    });
  });
});

test.describe('Library', () => {
  test.describe('when a signed-in user opens it', () => {
    test.beforeEach(async ({ page }) => {
      await fakeGoogle(page);
      await page.addInitScript(() => localStorage.setItem('trackr-signed-in-before', '1'));
      await page.goto('/library');
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
    });

    test('should show the first page of their list', async ({ page }) => {
      await expect(page.locator('main li')).toHaveCount(8);
    });

    test.describe('when they load more until the end', () => {
      test.beforeEach(async ({ page }) => {
        await page.getByRole('button', { name: 'Load more' }).click();
        await expect(page.locator('main li')).toHaveCount(16);
        await page.getByRole('button', { name: 'Load more' }).click();
      });

      test('should show all of it, once', async ({ page }) => {
        await expect(page.locator('main li')).toHaveCount(20);
        await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0);
      });
    });

    test.describe('when they choose a status', () => {
      test.beforeEach(async ({ page }) => {
        await page.getByText('Paused', { exact: true }).click();
      });

      test('should show only those, and say it in the address', async ({ page }) => {
        await expect(page).toHaveURL('/library?status=paused');
        await expect(page.locator('main li')).toHaveCount(3);
      });
    });
  });
});

test.describe('Title page', () => {
  test.describe('when a signed-in user changes the status of a title', () => {
    test.beforeEach(async ({ page }) => {
      await fakeGoogle(page);
      await page.addInitScript(() => localStorage.setItem('trackr-signed-in-before', '1'));
      await page.goto(`/title/${DETAIL.id}`);
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
      await page.getByRole('combobox', { name: 'On my list' }).selectOption('Completed');
      await expect(page.getByRole('combobox', { name: 'On my list' })).toBeEnabled();
    });

    test('should keep it after a reload', async ({ page }) => {
      await page.reload();

      await expect(page.getByRole('combobox', { name: 'On my list' })).toHaveValue('completed');
    });

    test.describe('when they remove it from their list', () => {
      test.beforeEach(async ({ page }) => {
        await page.getByRole('combobox', { name: 'On my list' }).selectOption('Not on my list');
        await expect(page.getByRole('combobox', { name: 'On my list' })).toBeEnabled();
        await page.reload();
      });

      test('should say it is not on the list', async ({ page }) => {
        await expect(page.getByRole('combobox', { name: 'On my list' })).toHaveValue('');
      });
    });
  });
});

test.describe('Episodes', () => {
  test.describe('when a signed-in user checks an episode', () => {
    test.beforeEach(async ({ page }) => {
      await fakeGoogle(page);
      await page.addInitScript(() => localStorage.setItem('trackr-signed-in-before', '1'));
      await page.goto(`/title/${DETAIL.id}`);
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
      await page.getByText('Season 1', { exact: true }).click();
      // It changes when the server has saved it, not before: click, then wait.
      await page.getByRole('checkbox', { name: 'Watched: Season 1, episode 1' }).click();
      await expect(
        page.getByRole('checkbox', { name: 'Watched: Season 1, episode 1' }),
      ).toBeChecked();
      await expect(
        page.getByRole('checkbox', { name: 'Watched: Season 1, episode 1' }),
      ).toBeEnabled();
    });

    test('should keep it after a reload', async ({ page }) => {
      await page.reload();
      await page.getByText('Season 1', { exact: true }).click();

      await expect(
        page.getByRole('checkbox', { name: 'Watched: Season 1, episode 1' }),
      ).toBeChecked();
    });

    test('should say it in the summary', async ({ page }) => {
      await expect(page.getByText('2 episodes · 2008 · 1 watched')).toBeVisible();
    });
  });
});
