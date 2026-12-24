import type { Page } from '@playwright/test';
import {
  ADAPTATION,
  BOOK,
  collectErrors,
  DETAIL,
  expect,
  FILM,
  MERGED_ID,
  NETFLIX_PAGE,
  SERIES,
  SERIES_FIRST,
  SERIES_SECOND,
  test,
} from './fixtures';

test.describe('Journey', () => {
  let errors: string[];

  test.beforeEach(({ page }) => {
    errors = collectErrors(page);
  });

  test.afterEach(() => {
    expect(errors).toEqual([]);
  });

  test.describe('search', () => {
    test.describe('when searching from Home', () => {
      test.beforeEach(async ({ page }) => {
        await page.goto('/');
        await page.getByRole('link', { name: 'Search titles…' }).click();
        // The box gets the focus as the page opens: typing before that would be lost.
        await expect(page.getByRole('searchbox')).toBeFocused();
        await page.keyboard.type('title');
        await page.keyboard.press('Enter');
      });

      test('should show the results', async ({ page }) => {
        await expect(page.getByRole('status')).toHaveText('20 titles');
        await expect(page).toHaveURL('/search?q=title');
      });

      test('should ask once', async ({ page, api }) => {
        await expect(page.getByRole('status')).toHaveText('20 titles');
        expect(api.searches()).toEqual(['/v1/search?q=title']);
      });

      test('should show the covers', async ({ page }) => {
        const cover = page.locator('main li img').first();

        await expect(cover).toHaveJSProperty('complete', true);
        await expect(cover).not.toHaveJSProperty('naturalWidth', 0);
      });
    });

    test.describe('when the results are on a phone', () => {
      test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 568 });
        await page.goto('/search?q=title');
        await page.getByRole('link', { name: 'Title 9', exact: true }).waitFor();
      });

      test('should have every name in one line', async ({ page }) => {
        const lines = await page
          .locator('main li h2')
          .evaluateAll((names) =>
            names.map((name) => name.scrollHeight / parseFloat(getComputedStyle(name).lineHeight)),
          );

        expect(lines.every((count) => count < 1.5)).toBe(true);
      });

      test('should never run the text under the clear button', async ({ page }) => {
        await page.getByRole('searchbox').fill('A very long search that does not fit');

        const box = await page.getByRole('searchbox').boundingBox();
        const clear = await page.getByRole('button', { name: 'Clear search' }).boundingBox();
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(clear?.x ?? 0);
      });

      test('should open a title from anywhere in its row', async ({ page }) => {
        const row = page.locator('main li').nth(1);
        const box = await row.boundingBox();
        await page.mouse.click((box?.x ?? 0) + 4, (box?.y ?? 0) + (box?.height ?? 0) - 4);

        await expect(page).toHaveURL(/\/title\//);
      });
    });

    test.describe('when typing on the search page', () => {
      test.beforeEach(async ({ page }) => {
        await page.goto('/search?q=ti');
        await page.getByRole('searchbox').focus();
        await page.keyboard.press('End');
      });

      test('should search once, when the typing pauses', async ({ page, api }) => {
        await page.keyboard.type('tle', { delay: 30 });

        await expect(page).toHaveURL('/search?q=title');
        await expect.poll(() => api.searches()).toEqual(['/v1/search?q=ti', '/v1/search?q=title']);
      });
    });

    test.describe('when using the arrows on the type', () => {
      test.beforeEach(async ({ page }) => {
        await page.goto('/search?q=title');
        await page.getByRole('radio', { name: 'All' }).focus();
      });

      test('should choose the next one', async ({ page }) => {
        await page.keyboard.press('ArrowRight');

        await expect(page).toHaveURL('/search?q=title&type=movie');
        await expect(page.getByRole('radio', { name: 'Films' })).toBeFocused();
      });
    });
  });

  test.describe('title', () => {
    test.describe('when a result is opened', () => {
      let scrolled: number;

      test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto('/search?q=title');
        // At the click itself, as Playwright may scroll until the very last moment.
        await page.evaluate(() =>
          document.addEventListener(
            'click',
            () => document.body.setAttribute('data-scrolled', String(window.scrollY)),
            { capture: true, once: true },
          ),
        );
        await page.getByRole('link', { name: 'Title 9', exact: true }).click();
        scrolled = Number(await page.locator('body').getAttribute('data-scrolled'));
        await page.getByRole('heading', { level: 1, name: DETAIL.name }).waitFor();
      });

      test('should start at the top', async ({ page }) => {
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
      });

      test('should return to the same place with Back', async ({ page, api }) => {
        await page.getByRole('button', { name: 'Back' }).click();

        await expect(page).toHaveURL('/search?q=title');
        expect(scrolled).toBeGreaterThan(200);
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scrolled);
        expect(api.searches()).toHaveLength(1);
      });

      test('should show a season, and another when its tab is chosen', async ({ page }) => {
        await expect(page.getByText('Pilot', { exact: true })).toBeVisible();

        await page.getByRole('tab', { name: 'S2, Season 2' }).click();

        await expect(page.getByRole('heading', { level: 3, name: 'Season 2' })).toBeVisible();
        await expect(page.getByText('Pilot', { exact: true })).toBeHidden();
      });

      test('should survive a reload', async ({ page }) => {
        await page.reload();

        await expect(page.getByRole('heading', { level: 1 })).toHaveText(DETAIL.name);
      });
    });

    test.describe('when it is opened directly', () => {
      test.beforeEach(async ({ page }) => {
        await page.goto(`/title/${DETAIL.id}`);
      });

      test('should go Home with Back', async ({ page }) => {
        await page.getByRole('button', { name: 'Back' }).click();

        await expect(page).toHaveURL('/');
      });
    });
  });

  test.describe('when a film is opened from the book it is based on', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/title/${BOOK.id}`);
      const adaptations = page.getByRole('region', { name: 'Adaptations' });
      await adaptations.getByRole('link', { name: 'Anna Karenina 2012 · Film' }).click();
    });

    test('should show the film, and the book under "Based on"', async ({ page }) => {
      await expect(page).toHaveURL(`/title/${ADAPTATION.id}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(ADAPTATION.name);
      await expect(
        page
          .getByRole('region', { name: 'Based on' })
          .getByRole('link', { name: `${BOOK.name} ${BOOK.year} · Book` }),
      ).toBeVisible();
    });

    test('should go back to the book with Back', async ({ page }) => {
      await expect(page).toHaveURL(`/title/${ADAPTATION.id}`);
      await page.getByRole('button', { name: 'Back' }).click();

      await expect(page).toHaveURL(`/title/${BOOK.id}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(BOOK.name);
      await expect(page.getByRole('region', { name: 'Adaptations' })).toBeVisible();
    });

    test('should open the book from it', async ({ page }) => {
      await page
        .getByRole('region', { name: 'Based on' })
        .getByRole('link', { name: `${BOOK.name} ${BOOK.year} · Book` })
        .click();

      await expect(page).toHaveURL(`/title/${BOOK.id}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(BOOK.name);
    });
  });

  test.describe('when the next book is opened from its series', () => {
    test.beforeEach(async ({ page, api }) => {
      api.book = SERIES_FIRST;
      api.series = SERIES;
      await page.goto(`/title/${SERIES_FIRST.id}`);
      await page
        .getByRole('region', { name: 'The Dune series' })
        .getByRole('link', { name: 'Dune Messiah Book 2' })
        .click();
    });

    test('should show it, marked in the same series', async ({ page }) => {
      await expect(page).toHaveURL(`/title/${SERIES_SECOND.id}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(SERIES_SECOND.name);
      const series = page.getByRole('region', { name: 'The Dune series' });
      await expect(series.locator('[aria-current="page"]')).toContainText('Dune Messiah');
      await expect(series.getByRole('link', { name: 'Dune Book 1' })).toBeVisible();
    });

    test('should go back to the first with Back', async ({ page }) => {
      await expect(page).toHaveURL(`/title/${SERIES_SECOND.id}`);
      await page.getByRole('button', { name: 'Back' }).click();

      await expect(page).toHaveURL(`/title/${SERIES_FIRST.id}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(SERIES_FIRST.name);
    });
  });

  test.describe("when a book's series line is followed", () => {
    test.beforeEach(async ({ page, api }) => {
      api.book = SERIES_FIRST;
      api.series = SERIES;
      await page.goto(`/title/${SERIES_FIRST.id}`);
      await page.getByRole('link', { name: 'Book 1 of the Dune series' }).click();
    });

    test('should bring its books into view', async ({ page }) => {
      await expect(page).toHaveURL(`/title/${SERIES_FIRST.id}#book-series`);
      await expect(page.getByRole('heading', { name: 'The Dune series' })).toBeInViewport();
    });

    test('should leave the page with one Back, as it does without it', async ({ page }) => {
      await page.getByRole('button', { name: 'Back' }).click();

      await expect(page).toHaveURL('/');
    });
  });

  test.describe('when a book merged into another is opened', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/title/${MERGED_ID}`);
    });

    test('should show the kept book, at its own address', async ({ page }) => {
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(BOOK.name);
      await expect(page).toHaveURL(`/title/${BOOK.id}`);
    });

    test('should go Home with Back', async ({ page }) => {
      await expect(page).toHaveURL(`/title/${BOOK.id}`);
      await page.getByRole('button', { name: 'Back' }).click();

      await expect(page).toHaveURL('/');
    });
  });

  test.describe('loading a title', () => {
    /** Where the name and the first block are, while loading and once loaded. */
    const positions = async (page: Page) => {
      const box = (selector: string) =>
        page
          .locator(selector)
          .first()
          .evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect);
      const header = await box('main [class*="header"]');
      const poster = await box('main [class*="poster"]');
      // Where the name is, and how tall the picture.
      return [header.top, poster.height];
    };

    for (const size of [
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      test.describe(`when a result is opened, ${size.width} px wide`, () => {
        let loading: number[];

        test.beforeEach(async ({ page, api }) => {
          await page.setViewportSize(size);
          await page.goto('/search?q=title');
          api.titleDelay = 1500;
          // Its cover is in the list already.
          await expect(page.locator('main li img').first()).toHaveJSProperty('complete', true);
          await page.getByRole('link', { name: 'Title 0', exact: true }).click();
          await page.getByRole('heading', { level: 1, name: 'Title 0' }).waitFor();
          loading = await positions(page);
        });

        test('should not move the header when the title arrives', async ({ page }) => {
          await page.getByRole('heading', { level: 1, name: DETAIL.name }).waitFor();

          const [header] = await positions(page);
          expect(Math.abs((header ?? 0) - (loading[0] ?? 0))).toBeLessThan(1);
        });

        test('should show the cover of the list, without asking for it again', async ({ page }) => {
          const covers: string[] = [];
          page.on('request', (request) => {
            // Covers only: the services' logos come from TMDB too.
            if (request.url().startsWith('https://image.tmdb.org/t/p/w500/')) {
              covers.push(request.url());
            }
          });
          await page.getByRole('heading', { level: 1, name: DETAIL.name }).waitFor();
          const cover = page.locator('article img[class*="poster"]');

          await expect(cover).toHaveJSProperty('complete', true);
          await expect(cover).not.toHaveJSProperty('naturalWidth', 0);
          expect(covers).toEqual([]);
        });
      });
    }

    for (const size of [
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      test.describe(`when a series is opened directly, ${size.width} px wide`, () => {
        let loading: number[];

        test.beforeEach(async ({ page, api }) => {
          await page.setViewportSize(size);
          api.titleDelay = 1500;
          await page.goto(`/title/${DETAIL.id}`);
          await page.getByTestId('title-skeleton').waitFor();
          loading = await positions(page);
        });

        test('should move the page less than 10 px when it arrives', async ({ page }) => {
          await page.getByRole('heading', { level: 1, name: DETAIL.name }).waitFor();

          const [header, poster] = await positions(page);
          expect(Math.abs((header ?? 0) - (loading[0] ?? 0))).toBeLessThan(10);
          expect(Math.abs((poster ?? 0) - (loading[1] ?? 0))).toBeLessThan(10);
        });
      });
    }
  });

  test.describe('back', () => {
    const back = (page: Page) => page.getByRole('button', { name: 'Back' }).click();

    test.beforeEach(async ({ page }) => {
      // Where Back must never end up: what was open before Trackr.
      await page.goto('about:blank');
    });

    test.describe('when the search was opened directly', () => {
      test.beforeEach(async ({ page }) => {
        await page.goto('/search?q=ti');
      });

      test('should go Home', async ({ page }) => {
        await back(page);

        await expect(page).toHaveURL('/');
      });

      test.describe('when something was typed', () => {
        test.beforeEach(async ({ page }) => {
          await page.getByRole('searchbox').fill('title');
          await page.waitForURL('/search?q=title');
        });

        test('should go Home', async ({ page }) => {
          await back(page);

          await expect(page).toHaveURL('/');
        });

        test.describe('when it was reloaded', () => {
          test.beforeEach(async ({ page }) => {
            await page.reload();
          });

          test('should go Home', async ({ page }) => {
            await back(page);

            await expect(page).toHaveURL('/');
          });
        });
      });
    });

    test.describe('when the search was opened from Feed', () => {
      test.beforeEach(async ({ page }) => {
        await page.goto('/feed');
        await page.getByRole('navigation').getByRole('link', { name: 'Home' }).click();
        await page.getByRole('link', { name: 'Search titles…' }).click();
        await page.getByRole('searchbox').fill('title');
        await page.keyboard.press('Enter');
        await page.waitForURL('/search?q=title');
      });

      test('should go to the page before it', async ({ page }) => {
        await back(page);

        await expect(page).toHaveURL('/');
      });

      test.describe('when the recent search is opened again', () => {
        test.beforeEach(async ({ page }) => {
          await page.getByRole('button', { name: 'Clear search' }).click();
          await page
            .getByRole('region', { name: 'Recent' })
            .getByRole('link', { name: 'title' })
            .click();
          await page.waitForURL('/search?q=title');
        });

        test('should show its results, with the text in the box', async ({ page }) => {
          await expect(page.getByRole('status')).toHaveText('20 titles');
          await expect(page.getByRole('searchbox')).toHaveValue('title');
        });

        test('should not have added pages to the history', async ({ page }) => {
          await back(page);

          await expect(page).toHaveURL('/');
        });
      });

      test.describe('when the page is reloaded empty', () => {
        test.beforeEach(async ({ page }) => {
          await page.goto('/search');
        });

        test('should still have the recent search', async ({ page }) => {
          await expect(
            page.getByRole('region', { name: 'Recent' }).getByRole('link', { name: 'title' }),
          ).toBeVisible();
        });

        test('should have the box ready to type in', async ({ page }) => {
          await expect(page.getByRole('searchbox')).toBeFocused();
        });
      });

      test.describe('when it was reloaded and something was typed', () => {
        test.beforeEach(async ({ page }) => {
          await page.reload();
          await page.getByRole('searchbox').fill('titles');
          await page.waitForURL('/search?q=titles');
        });

        test('should go to the page before it', async ({ page }) => {
          await back(page);

          await expect(page).toHaveURL('/');
        });

        test('should not have added pages to the history', async ({ page }) => {
          expect(await page.evaluate(() => (history.state as { idx: number }).idx)).toBe(2);
        });
      });
    });

    test.describe('when the title was opened from the results', () => {
      test.beforeEach(async ({ page }) => {
        await page.goto('/search?q=title');
        await page.getByRole('link', { name: 'Title 9', exact: true }).click();
        await page.getByRole('heading', { level: 1, name: DETAIL.name }).waitFor();
      });

      test.describe('when the skip link was used', () => {
        test.beforeEach(async ({ page }) => {
          await page.getByRole('link', { name: 'Skip to content' }).press('Enter');
        });

        test('should have the focus in the content', async ({ page }) => {
          await expect(page.getByRole('main')).toBeFocused();
        });

        test('should return to the results', async ({ page }) => {
          await back(page);

          await expect(page).toHaveURL('/search?q=title');
        });
      });

      test.describe('when it was reloaded', () => {
        test.beforeEach(async ({ page }) => {
          await page.reload();
        });

        test('should return to the results', async ({ page }) => {
          await back(page);

          await expect(page).toHaveURL('/search?q=title');
        });
      });
    });

    for (const width of [320, 390, 768, 1023, 1024, 1440]) {
      for (const path of ['/', '/search']) {
        test.describe(`when ${path} is ${width} px wide`, () => {
          test.beforeEach(async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await page.goto(path);
            await page.getByRole('heading', { level: 1 }).waitFor({ state: 'attached' });
          });

          test('should have the brand, unless Back takes its place', async ({ page }) => {
            const brand = page.getByRole('link', { name: 'Trackr' });

            await expect(brand).toHaveCount(path === '/search' && width < 1024 ? 0 : 1);
          });
        });
      }
    }
  });

  test.describe('tabs', () => {
    for (const name of ['Feed', 'Library', 'Discover']) {
      test.describe(`when ${name} is clicked`, () => {
        test.beforeEach(async ({ page }) => {
          await page.goto('/');
        });

        test('should open its page', async ({ page }) => {
          await page.getByRole('navigation').getByRole('link', { name }).click();

          await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
        });
      });
    }
  });

  test.describe('scroll', () => {
    test.describe('when the page before it was scrolled', () => {
      test.beforeEach(async ({ page }) => {
        // So small that Home has to scroll too.
        await page.setViewportSize({ width: 320, height: 568 });
        await page.goto('/search?q=title');
        await page.getByRole('link', { name: 'Title 9', exact: true }).waitFor();
        await page.evaluate(() => window.scrollTo(0, 800));
      });

      test('should start at the top', async ({ page }) => {
        await page.getByRole('navigation').getByRole('link', { name: 'Home' }).click();

        await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeAttached();
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
      });
    });
  });

  test.describe('theme', () => {
    for (const system of ['light', 'dark'] as const) {
      const other = system === 'light' ? 'dark' : 'light';

      test.describe(`when the system is ${system}`, () => {
        test.beforeEach(async ({ page }) => {
          await page.emulateMedia({ colorScheme: system });
          await page.goto('/');
        });

        test('should follow it', async ({ page }) => {
          await expect(page.locator('html')).toHaveAttribute('data-theme', system);
        });

        test.describe('when the other one is chosen', () => {
          test.beforeEach(async ({ page }) => {
            await page.getByRole('button', { name: `Switch to ${other} theme` }).click();
          });

          test('should still have it after a reload', async ({ page }) => {
            await page.reload();

            await expect(page.locator('html')).toHaveAttribute('data-theme', other);
          });
        });
      });
    }
  });

  test.describe('where to watch', () => {
    const panel = (page: Page) => page.getByRole('region', { name: 'Where to watch' });
    const more = (page: Page) => panel(page).getByRole('button', { name: /more ways to watch$/ });

    test.describe('when a series that streams is opened', () => {
      test.beforeEach(async ({ page }) => {
        await page.goto(`/title/${DETAIL.id}`);
      });

      test("should offer it on the title's own page on its service", async ({ page }) => {
        const main = panel(page).getByRole('link', { name: /^Watch on Netflix/ });

        await expect(main).toHaveAttribute('href', NETFLIX_PAGE);
        await expect(main).toHaveAttribute('target', '_blank');
      });

      test("should send renting or buying it to TMDB's page for the US", async ({ page }) => {
        await more(page).click();

        await expect(panel(page).getByRole('link', { name: /^Rent or buy/ })).toHaveAttribute(
          'href',
          'https://www.themoviedb.org/tv/1396-breaking-bad/watch?locale=US',
        );
      });

      test('should say for which country, and credit JustWatch', async ({ page }) => {
        await expect(panel(page).getByRole('combobox', { name: 'Country' })).toHaveValue('US');
        await expect(panel(page)).toContainText('Availability from JustWatch');
      });

      test('should open the others under the bar, and close them with Escape', async ({ page }) => {
        await more(page).click();
        await panel(page)
          .getByRole('link', { name: /^Rent or buy/ })
          .focus();
        await page.keyboard.press('Escape');

        await expect(panel(page).getByRole('link', { name: /^Rent or buy/ })).toBeHidden();
        await expect(more(page)).toBeFocused();
        await expect(more(page)).toHaveAttribute('aria-expanded', 'false');
      });

      test('should show the logo', async ({ page }) => {
        const logo = panel(page)
          .getByRole('link', { name: /^Watch on Netflix/ })
          .locator('img');

        await expect(logo).toHaveJSProperty('complete', true);
        await expect(logo).not.toHaveJSProperty('naturalWidth', 0);
      });
    });

    test.describe('when a film that is free, and can be rented, is opened', () => {
      test.beforeEach(async ({ page }) => {
        await page.goto(`/title/${FILM.id}`);
      });

      test("should offer the free service through TMDB's page, and renting or buying it", async ({
        page,
      }) => {
        await expect(panel(page).getByRole('link', { name: /^Watch on Kanopy/ })).toHaveAttribute(
          'href',
          'https://www.themoviedb.org/movie/976893-perfect-days/watch?locale=US',
        );
        await more(page).click();
        await expect(panel(page).getByRole('link', { name: /^Rent or buy/ })).toBeVisible();
      });
    });

    test.describe('when Spain is chosen for a film', () => {
      test.beforeEach(async ({ page }) => {
        await page.goto(`/title/${FILM.id}`);
        const select = panel(page).getByRole('combobox', { name: 'Country' });
        // As a person reaches it: selectOption alone doesn't focus it.
        await select.focus();
        await select.selectOption('Spain');
      });

      test("should show Spain's services, with the focus still on the select", async ({ page }) => {
        await expect(
          panel(page).getByRole('link', { name: /^Watch on Amazon Prime Video/ }),
        ).toBeVisible();
        await expect(panel(page).getByRole('combobox', { name: 'Country' })).toBeFocused();
      });

      test('should still be Spain after a reload', async ({ page, api }) => {
        await expect(
          panel(page).getByRole('link', { name: /^Watch on Amazon Prime Video/ }),
        ).toBeVisible();

        await page.reload();

        await expect(panel(page).getByRole('combobox', { name: 'Country' })).toHaveValue('ES');
        await expect(
          panel(page).getByRole('link', { name: /^Watch on Amazon Prime Video/ }),
        ).toBeVisible();
        expect(api.requests.filter((path) => path.includes('/watch'))).toEqual([
          `/v1/titles/${FILM.id}/watch?country=US`,
          `/v1/titles/${FILM.id}/watch?country=ES`,
          `/v1/titles/${FILM.id}/watch?country=ES`,
        ]);
      });
    });

    test.describe('when a film streams nowhere', () => {
      test.beforeEach(async ({ page, api }) => {
        api.watch = {};
        await page.goto(`/title/${FILM.id}`);
      });

      test('should say so', async ({ page }) => {
        await expect(panel(page)).toContainText('Not streaming right now.');
        await expect(panel(page).getByRole('link', { name: /^Watch on/ })).toHaveCount(0);
      });
    });

    test.describe('when a book is opened', () => {
      test.beforeEach(async ({ page }) => {
        await page.goto(`/title/${BOOK.id}`);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(BOOK.name);
      });

      test('should not ask, nor show it', async ({ page, api }) => {
        await expect(panel(page)).toHaveCount(0);
        expect(api.requests.filter((path) => path.includes('/watch'))).toEqual([]);
      });
    });
  });
});
