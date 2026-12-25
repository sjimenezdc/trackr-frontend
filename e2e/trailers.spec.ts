import type { Page } from '@playwright/test';
import { DETAIL, expect, test } from './fixtures';

const button = (page: Page) => page.getByRole('button', { name: 'Trailer 6 videos' });
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Breaking Bad' });
const player = (page: Page) => sheet(page).locator('iframe');

test.describe('Trailers', () => {
  for (const size of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    test.describe(`when the screen is ${size.width} px wide`, () => {
      test.beforeEach(async ({ page }) => {
        await page.setViewportSize(size);
        await page.goto(`/title/${DETAIL.id}`);
        await button(page).click();
      });

      test('should play the first trailer in a sheet, from YouTube without cookies', async ({
        page,
      }) => {
        await expect(player(page)).toHaveAttribute('title', 'Trailer: Final Season Trailer');
        await expect(player(page)).toHaveAttribute(
          'src',
          /^https:\/\/www\.youtube-nocookie\.com\/embed\/trailerBB01\?autoplay=1&/,
        );
        await expect(player(page)).toBeFocused();
      });

      test('should play another video in the same player', async ({ page }) => {
        await sheet(page).getByText('More videos · 2').click();
        await sheet(page)
          .getByRole('button', { name: /^Gag Reel/ })
          .click();

        await expect(player(page)).toHaveCount(1);
        await expect(player(page)).toHaveAttribute('title', 'Trailer: Gag Reel');
        await expect(sheet(page).getByRole('button', { name: /^Gag Reel/ })).toHaveAttribute(
          'aria-current',
          'true',
        );
      });

      test('should close on Escape, stopping the video, and give focus back', async ({ page }) => {
        await page.keyboard.press('Escape');

        await expect(sheet(page)).toHaveCount(0);
        await expect(page.locator('iframe')).toHaveCount(0);
        await expect(button(page)).toBeFocused();
      });

      test('should close on ✕', async ({ page }) => {
        await sheet(page).getByRole('button', { name: 'Close' }).click();

        await expect(sheet(page)).toHaveCount(0);
        await expect(button(page)).toBeFocused();
      });

      test('should keep Tab inside', async ({ page }) => {
        for (let step = 0; step < 12; step++) await page.keyboard.press('Tab');

        expect(await page.evaluate(() => Boolean(document.activeElement?.closest('dialog')))).toBe(
          true,
        );
      });
    });
  }

  test.describe('when a Short is played', () => {
    const ratio = async (page: Page) => {
      const box = (await player(page).boundingBox())!;
      return Math.round((box.width / box.height) * 100);
    };

    for (const size of [
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
    ]) {
      test.describe(`when the screen is ${size.width} px wide`, () => {
        test.beforeEach(async ({ page }) => {
          await page.setViewportSize(size);
          await page.goto(`/title/${DETAIL.id}`);
          await button(page).click();
          await sheet(page).getByRole('button', { name: 'Tread lightly.' }).click();
        });

        test('should play it tall, the Shorts first', async ({ page }) => {
          await expect(player(page)).toHaveAttribute('title', 'Trailer: Tread lightly.');
          await expect.poll(() => ratio(page)).toBe(56);
          await expect(sheet(page).getByRole('heading', { level: 3 })).toHaveText([
            'Shorts · 2',
            'Trailers · 2',
          ]);
        });

        test('should play a trailer wide again', async ({ page }) => {
          await sheet(page)
            .getByRole('button', { name: /^Final Season Trailer/ })
            .click();

          await expect.poll(() => ratio(page)).toBe(178);
          await expect(sheet(page).getByRole('heading', { level: 3 }).first()).toHaveText(
            'Trailers · 2',
          );
        });
      });
    }
  });

  test.describe('easing', () => {
    const easing = (page: Page) =>
      player(page).evaluate((frame) => {
        const { transitionProperty, transitionDuration } = getComputedStyle(frame.parentElement!);
        return [transitionProperty, parseFloat(transitionDuration)];
      });

    test.describe('when nothing asks for less motion', () => {
      test.beforeEach(async ({ page }) => {
        await page.goto(`/title/${DETAIL.id}`);
        await button(page).click();
      });

      test('should ease from one shape to the next in 200 ms', async ({ page }) => {
        expect(await easing(page)).toEqual(['--player-ratio', 0.2]);
      });
    });

    test.describe('when the system asks for less motion', () => {
      test.beforeEach(async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto(`/title/${DETAIL.id}`);
        await button(page).click();
      });

      test('should change shape at once', async ({ page }) => {
        const [, seconds] = await easing(page);

        expect(seconds).toBeLessThan(0.001);
      });
    });
  });

  test.describe('when the screen is a phone', () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/title/${DETAIL.id}`);
      await button(page).click();
    });

    test('should fill the screen, the list under the player', async ({ page }) => {
      const box = await sheet(page).boundingBox();
      const frame = await player(page).boundingBox();
      const list = await sheet(page).getByRole('region', { name: 'Trailers · 2' }).boundingBox();

      expect([
        box,
        Math.round((frame!.width / frame!.height) * 100),
        list!.y > frame!.y + frame!.height,
      ]).toEqual([{ x: 0, y: 0, width: 390, height: 844 }, 178, true]);
    });
  });

  test.describe('when the screen is a computer', () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`/title/${DETAIL.id}`);
      await button(page).click();
    });

    test('should be a dialog over the page, the list beside the player', async ({ page }) => {
      const box = (await sheet(page).boundingBox())!;
      const frame = (await player(page).boundingBox())!;
      const list = (await sheet(page).getByRole('region', { name: 'Trailers · 2' }).boundingBox())!;

      expect({
        centred: Math.abs(box.x + box.width / 2 - 720) < 2,
        narrower: box.width < 1440,
        beside: list.x >= frame.x + frame.width,
        wide: Math.round((frame.width / frame.height) * 100),
      }).toEqual({ centred: true, narrower: true, beside: true, wide: 178 });
    });
  });
});
