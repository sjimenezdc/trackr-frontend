import type { Page } from '@playwright/test';
import {
  BOOK,
  collectErrors,
  DETAIL,
  expect,
  fakeGoogle,
  FILM,
  haveSession,
  SESSION_COOKIE,
  test,
} from './fixtures';

test.describe('Sign in', () => {
  let errors: string[];

  test.beforeEach(async ({ page }) => {
    errors = collectErrors(page);
    await fakeGoogle(page);
  });

  async function signIn(page: Page): Promise<void> {
    await page.goto('/');
    await page.getByRole('banner').getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('button', { name: 'Continue as Ana' }).click();
  }

  const session = async (page: Page) =>
    (await page.context().cookies()).find(({ name }) => name === SESSION_COOKIE);

  test.describe('when Google gives a token that Trackr accepts', () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page);
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
    });

    test('should show who is signed in', async ({ page }) => {
      await expect(page.getByRole('banner').getByRole('button', { name: 'Sign in' })).toHaveCount(
        0,
      );
    });

    test('should have a session cookie that scripts cannot read', async ({ page }) => {
      expect(await session(page)).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax' });
      expect(await page.evaluate(() => document.cookie)).not.toContain(SESSION_COOKIE);
    });

    test('should send the token once, to start the session, and never as a header', async ({
      api,
    }) => {
      expect(api.requests.filter((request) => request === '/v1/sessions')).toHaveLength(1);
      expect(api.authorizations).toEqual([]);
    });

    test('should keep nothing in storage', async ({ page }) => {
      expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([
        0, 0,
      ]);
    });

    test('should show the menu, with no error in the page', async ({ page }) => {
      await page.getByRole('button', { name: 'Account of Ana' }).click();

      await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
      expect(errors).toEqual([]);
    });
  });

  test.describe('when signed in and the page is reloaded', () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page);
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
      await page.reload();
    });

    test('should still be signed in, without asking Google', async ({ page }) => {
      await expect(page.getByRole('button', { name: 'Account of Ana' })).toBeVisible();
      expect(await page.evaluate(() => 'fakeGoogle' in window)).toBe(false);
    });

    test.describe('when Trackr takes a while to say who it is', () => {
      test.beforeEach(async ({ page }) => {
        await page.route('**/v1/me', async (route) => {
          await new Promise((resolve) => setTimeout(resolve, 500));
          await route.fallback();
        });
        await page.reload();
      });

      test('should show no Sign in meanwhile, then the account', async ({ page }) => {
        // One look, while Trackr hasn't answered: a check that retries would miss a flash.
        await page.getByRole('heading', { level: 1 }).waitFor();
        expect(await page.getByRole('banner').getByRole('button').allTextContents()).not.toContain(
          'Sign in',
        );
        await expect(page.getByRole('button', { name: 'Account of Ana' })).toBeVisible();
      });
    });
  });

  test.describe('when signed in and another tab is opened', () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page);
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
    });

    test('should be signed in there too', async ({ page }) => {
      const other = await page.context().newPage();
      await other.goto('/library');

      await expect(other.getByRole('button', { name: 'Account of Ana' })).toBeVisible();
    });
  });

  test.describe('when the user signs out', () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page);
      await page.getByRole('button', { name: 'Account of Ana' }).click();
      await page.getByRole('button', { name: 'Sign out' }).click();
      await page.getByRole('banner').getByRole('button', { name: 'Sign in' }).waitFor();
    });

    test('should end the session, and clear its cookie', async ({ page, api }) => {
      expect(api.sessions.size).toBe(0);
      expect(await session(page)).toBeUndefined();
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
        await page.getByRole('banner').getByRole('button', { name: 'Sign in' }).waitFor();
      });

      test('should stay signed out, without asking Google', async ({ page }) => {
        await expect(page.getByRole('button', { name: /Account of/ })).toHaveCount(0);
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
      await page.getByRole('banner').getByRole('button', { name: 'Sign in' }).waitFor();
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
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto('/library');
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
    });

    test('should show a shelf per status, and the rarer ones together', async ({ page }) => {
      await expect(page.getByRole('heading', { level: 2 })).toHaveText([
        'In progress',
        'Planned',
        'Completed',
        'Paused, dropped and repeating',
      ]);
    });

    test.describe('when they jump to a status', () => {
      test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 700 });
        await page
          .getByRole('navigation', { name: 'Statuses' })
          .getByRole('link', { name: 'Dropped 3' })
          .click();
      });

      test('should show its list', async ({ page }) => {
        await expect(
          page.getByRole('region', { name: 'Paused, dropped and repeating' }),
        ).toBeInViewport();
      });
    });

    test.describe('when they see all of a status', () => {
      test.beforeEach(async ({ page }) => {
        await page.getByRole('link', { name: 'See all completed' }).click();
      });

      test('should show only those, and say it in the address', async ({ page }) => {
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Completed');
        await expect(page).toHaveURL('/library?status=completed');
        await expect(page.locator('main li')).toHaveCount(3);
      });

      test.describe('when they go back to the shelves', () => {
        test.beforeEach(async ({ page }) => {
          await page.getByRole('link', { name: '‹ Library' }).click();
        });

        test('should show the shelves', async ({ page }) => {
          await expect(page).toHaveURL('/library');
          await expect(page.getByRole('navigation', { name: 'Statuses' })).toBeVisible();
        });
      });
    });
  });

  test.describe('when a signed-in user has watched what has aired of a series', () => {
    test.beforeEach(async ({ page, api }) => {
      api.watched = new Set(['1x1']);
      api.entries = api.entries.map(({ entry, title }) =>
        // The series itself: the list's title of the same id is a film.
        title.id === DETAIL.id
          ? { entry: { ...entry, status: 'in_progress' }, title: DETAIL }
          : { entry, title },
      );
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto('/library');
    });

    test('should say how far they are on its cover', async ({ page }) => {
      await expect(
        page
          .getByRole('region', { name: 'In progress' })
          .getByRole('link', { name: `${DETAIL.name} 1 / 1 episodes` }),
      ).toHaveAttribute('href', `/title/${DETAIL.id}`);
    });
  });

  test.describe('when a signed-in user sees all of a long status, and loads more until the end', () => {
    test.beforeEach(async ({ page, api }) => {
      api.entries = api.entries.map(({ entry, title }) => ({
        entry: { ...entry, status: 'completed' },
        title,
      }));
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto('/library?status=completed');
      await expect(page.locator('main li')).toHaveCount(8);
      await page.getByRole('button', { name: 'Load more' }).click();
      await expect(page.locator('main li')).toHaveCount(16);
      await page.getByRole('button', { name: 'Load more' }).click();
    });

    test('should show all of it, once', async ({ page }) => {
      await expect(page.locator('main li')).toHaveCount(20);
      await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0);
    });
  });
});

test.describe('Title page', () => {
  test.describe('when a signed-in user adds a series with one tap', () => {
    test.beforeEach(async ({ page, api }) => {
      api.entries = api.entries.filter(({ title }) => title.id !== DETAIL.id);
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto(`/title/${DETAIL.id}`);
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
      await page.getByRole('button', { name: 'Start watching' }).click();
    });

    test('should show its status, with the focus on it', async ({ page }) => {
      await expect(page.getByRole('combobox', { name: 'Status' })).toHaveValue('in_progress');
      await expect(page.getByRole('combobox', { name: 'Status' })).toBeFocused();
    });

    test('should keep it after a reload', async ({ page }) => {
      await expect(page.getByRole('combobox', { name: 'Status' })).toBeEnabled();
      await page.reload();

      await expect(page.getByRole('combobox', { name: 'Status' })).toHaveValue('in_progress');
    });

    test.describe('when they change its status', () => {
      test.beforeEach(async ({ page }) => {
        await page.getByRole('combobox', { name: 'Status' }).selectOption('Completed');
        await expect(page.getByRole('combobox', { name: 'Status' })).toBeEnabled();
        await page.reload();
      });

      test('should keep it after a reload', async ({ page }) => {
        await expect(page.getByRole('combobox', { name: 'Status' })).toHaveValue('completed');
      });
    });

    test('should offer no stars while it is in progress', async ({ page }) => {
      await expect(page.getByRole('combobox', { name: 'Status' })).toBeEnabled();

      await expect(page.getByRole('button', { name: 'Rate 4 stars' })).toBeHidden();
    });

    test.describe('when they complete it and rate it', () => {
      const rating = (p: Page) => p.getByRole('region', { name: /^(Your rating|How was it\?)$/ });
      /** Nothing is being saved. An empty status is hidden, so not found by role. */
      const saved = (p: Page) => expect(rating(p).getByText('Saving…')).toBeHidden();

      test.beforeEach(async ({ page }) => {
        await page.getByRole('combobox', { name: 'Status' }).selectOption('Completed');
        await expect(page.getByRole('combobox', { name: 'Status' })).toBeEnabled();
        await page.getByRole('button', { name: 'Rate 4 stars' }).click();
        await page.getByRole('button', { name: 'Rate 4 stars' }).click();
        await expect(rating(page)).toContainText('3,5 stars');
        await saved(page);
      });

      test('should keep it after a reload', async ({ page }) => {
        await page.reload();

        await expect(rating(page)).toContainText('3,5 stars');
      });

      test.describe('when they clear it, behind ⋯', () => {
        test.beforeEach(async ({ page }) => {
          await page.getByRole('button', { name: 'Rate the parts' }).click();
          await page.getByRole('button', { name: 'Clear your rating' }).click();
          await expect(rating(page)).toContainText('not rated');
          await saved(page);
          await page.reload();
        });

        test('should stay unrated after a reload', async ({ page }) => {
          await expect(rating(page)).toContainText('not rated');
        });
      });
    });

    test.describe('when they remove it from the library', () => {
      test.beforeEach(async ({ page }) => {
        await page
          .getByRole('combobox', { name: 'Status' })
          .selectOption({ label: 'Remove from library' });
        await page.getByRole('region', { name: 'Removed from your library' }).waitFor();
      });

      test('should say so, with the focus on Undo', async ({ page }) => {
        await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused();
      });

      test.describe('when they undo it', () => {
        test.beforeEach(async ({ page }) => {
          await page.getByRole('button', { name: 'Undo' }).click();
        });

        test('should be in progress again', async ({ page }) => {
          await expect(page.getByRole('combobox', { name: 'Status' })).toHaveValue('in_progress');
        });
      });

      test.describe('when the page is opened again', () => {
        test.beforeEach(async ({ page }) => {
          await page.reload();
        });

        test('should say it is not on the list, as on any visit', async ({ page }) => {
          await expect(page.getByRole('region', { name: 'Not in your library yet' })).toBeVisible();
        });
      });
    });
  });

  test.describe("when a signed-in user rates a book's writing", () => {
    const writing = (p: Page) => p.getByRole('group', { name: 'Writing' });
    /** Marked as finished here, the panel asks "How was it?" until it is rated. */
    const saving = (p: Page) =>
      p.getByRole('region', { name: /^(Your rating|How was it\?)$/ }).getByText('Saving…');

    test.beforeEach(async ({ page, api }) => {
      api.entries = api.entries.filter(({ title }) => title.id !== BOOK.id);
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto(`/title/${BOOK.id}`);
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
      await page.getByRole('button', { name: 'Already finished? Mark as finished' }).click();
      await page.getByRole('button', { name: 'Rate 4 stars' }).click();
      await expect(saving(page)).toBeHidden();
      await page.getByRole('button', { name: 'Rate the parts' }).click();
      await page.getByRole('button', { name: 'Rate writing 5 stars' }).click();
      await expect(writing(page)).toContainText('5 stars');
      await expect(saving(page)).toBeHidden();
      await page.reload();
    });

    test('should keep it after a reload, behind ⋯', async ({ page }) => {
      await page.getByRole('button', { name: 'Edit the parts' }).click();

      await expect(writing(page)).toContainText('5 stars');
    });
  });

  test.describe('when a signed-in user removes a book they are reading', () => {
    const page = (p: Page) => p.getByRole('spinbutton', { name: 'Page', exact: true });
    /** The page field is behind + in the tracking bar. */
    const openPage = (p: Page) => p.getByRole('button', { name: 'Update your page' }).click();

    test.beforeEach(async ({ page: p, api }) => {
      await fakeGoogle(p);
      await haveSession(p, api);
      await p.goto(`/title/${BOOK.id}`);
      await p.getByRole('button', { name: 'Account of Ana' }).waitFor();
      await p.getByRole('button', { name: 'Want to read' }).click();
      await openPage(p);
      await page(p).fill('120');
      await p.getByRole('button', { name: 'Save' }).click();
      await expect(p.getByRole('combobox', { name: 'Status' })).toHaveValue('in_progress');
      await p
        .getByRole('combobox', { name: 'Status' })
        .selectOption({ label: 'Remove from library' });
      await p.getByRole('region', { name: 'Removed from your library' }).waitFor();
    });

    test('should forget the page too', async ({ page: p }) => {
      await p.getByRole('button', { name: 'Want to read' }).click();
      await openPage(p);

      await expect(page(p)).toHaveValue('');
    });

    test('should leave Continue', async ({ page: p }) => {
      await p.goto('/');

      await expect(p.getByRole('link', { name: BOOK.name })).toHaveCount(0);
    });

    test.describe('when they undo it', () => {
      test.beforeEach(async ({ page: p }) => {
        await p.getByRole('button', { name: 'Undo' }).click();
        await p.getByRole('region', { name: 'In your library' }).waitFor();
      });

      test('should put back the status, with the focus on it, and the page', async ({
        page: p,
      }) => {
        await expect(p.getByRole('combobox', { name: 'Status' })).toHaveValue('in_progress');
        await expect(p.getByRole('combobox', { name: 'Status' })).toBeFocused();
        await openPage(p);
        await expect(page(p)).toHaveValue('120');
      });

      test('should keep them after a reload', async ({ page: p }) => {
        await p.reload();
        await openPage(p);

        await expect(page(p)).toHaveValue('120');
        await expect(p.getByRole('combobox', { name: 'Status' })).toHaveValue('in_progress');
      });
    });
  });

  test.describe('when a signed-in user marks a book as finished', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto(`/title/${BOOK.id}`);
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
      await page.getByRole('button', { name: 'Already finished? Mark as finished' }).click();
      await expect(page.getByRole('combobox', { name: 'Status' })).toBeEnabled();
      await page.reload();
    });

    test('should keep it as completed', async ({ page }) => {
      await expect(page.getByRole('combobox', { name: 'Status' })).toHaveValue('completed');
    });
  });

  test.describe('when a signed-in user marks a film as watched', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto(`/title/${FILM.id}`);
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
      await page.getByRole('button', { name: 'Mark as watched' }).click();
      await expect(page.getByRole('combobox', { name: 'Status' })).toBeEnabled();
      await page.goto('/library');
    });

    test('should show it in the library', async ({ page }) => {
      await expect(page.getByRole('link', { name: /Perfect Days/ })).toBeVisible();
    });
  });
});

test.describe('Reading', () => {
  test.describe('when a signed-in user saves the page they are on in a book', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto(`/title/${BOOK.id}`);
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
      await page.getByRole('button', { name: 'Want to read' }).click();
      await page.getByRole('button', { name: 'Update your page' }).click();
      await page.getByRole('spinbutton', { name: 'Page', exact: true }).fill('120');
      await page.getByRole('button', { name: 'Save' }).click();
      // Saved when the field is enabled again with the page.
      await expect(page.getByRole('spinbutton', { name: 'Page', exact: true })).toBeEnabled();
    });

    test('should put the book on the list, in progress', async ({ page }) => {
      await expect(page.getByRole('combobox', { name: 'Status' })).toHaveValue('in_progress');
    });

    test('should keep the page after a reload', async ({ page }) => {
      await page.reload();
      await page.getByRole('button', { name: 'Update your page' }).click();

      await expect(page.getByRole('spinbutton', { name: 'Page', exact: true })).toHaveValue('120');
    });

    test('should show it first in Continue on Home', async ({ page }) => {
      await page.goto('/');
      const first = page.getByRole('region', { name: 'Continue' }).getByRole('article').first();

      await expect(first).toContainText('Anna Karenina');
      await expect(first).toContainText('Page 120 of about 660');
    });
  });
});

test.describe('Episodes', () => {
  test.describe('when a signed-in user checks an episode', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto(`/title/${DETAIL.id}`);
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
      await page.getByRole('tab', { name: 'S1, Season 1' }).click();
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
      await page.getByRole('tab', { name: 'S1, Season 1' }).click();

      await expect(
        page.getByRole('checkbox', { name: 'Watched: Season 1, episode 1' }),
      ).toBeChecked();
    });

    test('should count it under the season and on its tab', async ({ page }) => {
      await expect(page.getByText('1 of 1 watched')).toBeVisible();
      await expect(page.getByRole('tab', { name: 'S1, Season 1, 1 of 1 watched' })).toBeVisible();
    });
  });

  test.describe('when checking an episode fails, and then Try again works', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto(`/title/${DETAIL.id}`);
      await page.getByRole('checkbox', { name: 'Watched: Season 1, episode 1' }).waitFor();
      api.failWith = 500;
      await page.getByRole('checkbox', { name: 'Watched: Season 1, episode 1' }).click();
    });

    test('should say why under its row, and save it on Try again', async ({ page, api }) => {
      const row = page.getByRole('listitem').filter({ hasText: 'Pilot' });
      await expect(row).toContainText('Your progress couldn’t be saved.');
      await expect(
        page.getByRole('checkbox', { name: 'Watched: Season 1, episode 1' }),
      ).not.toBeChecked();

      api.failWith = null;
      await row.getByRole('button', { name: 'Try again' }).click();

      await expect(
        page.getByRole('checkbox', { name: 'Watched: Season 1, episode 1' }),
      ).toBeChecked();
      await expect(row).not.toContainText('Your progress couldn’t be saved.');
    });
  });

  test.describe("when a signed-in user marks the next episode with Up next's Watched", () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto(`/title/${DETAIL.id}`);
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
      await page.getByRole('button', { name: 'Watched', exact: true }).click();
      await expect(page.getByText('1 of 1 episodes watched')).toBeAttached();
    });

    test('should check it in Seasons, and Up next goes', async ({ page }) => {
      await expect(
        page.getByRole('checkbox', { name: 'Watched: Season 1, episode 1' }),
      ).toBeChecked();
      await expect(page.getByText('Up next')).toHaveCount(0);
    });
  });

  test.describe('when a signed-in user marks the next episode from the bar', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      await page.goto(`/title/${DETAIL.id}`);
      await page.getByRole('button', { name: 'Account of Ana' }).waitFor();
      await page.getByRole('button', { name: 'Mark S1 E1 watched' }).click();
      await expect(page.getByText('1 of 1 episodes watched')).toBeAttached();
    });

    test('should check it in Seasons', async ({ page }) => {
      await page.getByRole('tab', { name: 'S1, Season 1' }).click();

      await expect(
        page.getByRole('checkbox', { name: 'Watched: Season 1, episode 1' }),
      ).toBeChecked();
    });

    test('should offer no next episode, as none has aired', async ({ page }) => {
      await expect(page.getByRole('button', { name: /^Mark S/ })).toHaveCount(0);
    });
  });
});

test.describe('Session ends', () => {
  test.beforeEach(async ({ page, api }) => {
    await fakeGoogle(page);
    await haveSession(page, api);
  });

  test.describe('when it ends while the list is open, and a status is opened', () => {
    test.beforeEach(async ({ page, api }) => {
      await page.goto('/library');
      await page.locator('main li').first().waitFor();
      api.sessions.clear();
      await page.getByRole('link', { name: 'See all completed' }).click();
    });

    test('should offer to sign in again, on the same page', async ({ page }) => {
      await expect(page.getByRole('banner').getByRole('button', { name: 'Sign in' })).toBeVisible();
      await expect(page.getByText('Sign in to see your list', { exact: false })).toBeVisible();
      await expect(page).toHaveURL('/library?status=completed');
    });
  });

  test.describe('when it ends on a title, and the title is added', () => {
    test.beforeEach(async ({ page, api }) => {
      api.entries = api.entries.filter(({ title }) => title.id !== DETAIL.id);
      await page.goto(`/title/${DETAIL.id}`);
      await page.getByRole('button', { name: 'Want to watch' }).waitFor();
      api.sessions.clear();
      await page.getByRole('button', { name: 'Want to watch' }).click();
    });

    test('should offer to sign in again, and keep the title', async ({ page }) => {
      await expect(page.getByRole('banner').getByRole('button', { name: 'Sign in' })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Not in your library yet' })).toHaveCount(0);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(DETAIL.name);
    });

    test.describe('when they sign in again', () => {
      test.beforeEach(async ({ page }) => {
        await page.getByRole('banner').getByRole('button', { name: 'Sign in' }).click();
        await page.getByRole('button', { name: 'Continue as Ana' }).click();
      });

      test('should show their list again, still on the title', async ({ page }) => {
        await expect(page.getByRole('region', { name: 'Not in your library yet' })).toBeVisible();
        await expect(page).toHaveURL(`/title/${DETAIL.id}`);
      });
    });
  });
});
