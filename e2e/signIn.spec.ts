import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** A token shaped like Google's, valid for an hour. Only its middle part is read. */
function fakeToken(name: string): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${part({ alg: 'RS256' })}.${part({ sub: '1', name, email: 'ana@example.com', exp })}.fake`;
}

/**
 * Google's script, faked: its button signs in as Ana, and its prompt does too, without a click,
 * when auto select is on. What the page asked of it is kept in window.fakeGoogle.
 */
async function fakeGoogle(page: Page, token: string): Promise<void> {
  await page.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `
        window.fakeGoogle = { prompts: 0, disabled: 0, config: null };
        window.google = { accounts: { id: {
          initialize(config) { window.fakeGoogle.config = config; },
          renderButton(parent) {
            const button = document.createElement('button');
            button.textContent = 'Continue as Ana';
            button.onclick = () => window.fakeGoogle.config.callback({ credential: ${JSON.stringify(token)} });
            parent.append(button);
          },
          prompt() {
            window.fakeGoogle.prompts++;
            if (window.fakeGoogle.config.auto_select) {
              window.fakeGoogle.config.callback({ credential: ${JSON.stringify(token)} });
            }
          },
          disableAutoSelect() { window.fakeGoogle.disabled++; },
        } } };
      `,
    }),
  );
}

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
    await fakeGoogle(page, fakeToken('Ana'));
  });

  async function signIn(page: Page): Promise<void> {
    await page.goto('/');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('button', { name: 'Continue as Ana' }).click();
  }

  test.describe('when Google gives a token that Trackr accepts', () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page);
    });

    test('should show who is signed in', async ({ page }) => {
      await expect(page.getByRole('button', { name: 'Account of Ana' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Sign in' })).toHaveCount(0);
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
      await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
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
        await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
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
      await page.getByRole('button', { name: 'Sign in' }).click();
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
