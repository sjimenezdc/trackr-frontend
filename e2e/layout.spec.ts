import { expect, openScreen, SCREENS, test } from './fixtures';

const SIZES = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  // A phone on its side.
  { width: 844, height: 390 },
];

test.describe('Layout', () => {
  for (const screen of SCREENS) {
    test.describe(screen.name, () => {
      for (const size of SIZES) {
        test.describe(`when the screen is ${size.width} × ${size.height}`, () => {
          test.beforeEach(async ({ page, api }) => {
            await page.setViewportSize(size);
            await openScreen(page, api, screen);
          });

          test('should not scroll sideways', async ({ page }) => {
            const { content, visible } = await page.evaluate(() => ({
              content: document.documentElement.scrollWidth,
              visible: document.documentElement.clientWidth,
            }));

            expect(content).toBeLessThanOrEqual(visible);
          });

          test('should have targets of at least 44 px', async ({ page }) => {
            expect(await page.evaluate(smallTargets)).toEqual([]);
          });

          test('should not cover the end of the page', async ({ page }) => {
            // An open modal dialog covers the page on purpose: then it is the dialog's own end.
            const dialog = page.locator('dialog[open]');
            const notice = (await dialog.count())
              ? dialog.locator('button:visible, summary:visible').last()
              : page.getByRole('contentinfo').getByRole('paragraph');
            // Scrolled again on each try: the page can still grow after the first scroll (WebKit,
            // a phone on its side, found 2026-12-09), and then the notice is below the screen.
            await expect
              .poll(
                async () => {
                  await page.evaluate(() => {
                    window.scrollTo(0, document.body.scrollHeight);
                    // The dialog, and the list inside it that scrolls on its own from 64rem.
                    for (const scroller of document.querySelectorAll(
                      'dialog[open], dialog[open] *',
                    )) {
                      if (scroller.scrollHeight > scroller.clientHeight)
                        scroller.scrollTop = scroller.scrollHeight;
                    }
                  });
                  return notice.evaluate(isOnTop);
                },
                { message: 'the notice is visible' },
              )
              .toBe(true);
          });
        });
      }
    });
  }
});

/** Runs in the page. */
function smallTargets(): string[] {
  const targets = document.querySelectorAll<HTMLElement>('a, button, summary, input, label');
  return [...targets].flatMap((target) => {
    // Cards are links that cover all of the card, with ::after.
    const coversCard = getComputedStyle(target, '::after').position === 'absolute';
    // What is inside a label can be tapped on all of it.
    const area = (coversCard ? target.offsetParent : target.closest('label')) ?? target;
    // Hidden labels and what isn't shown are no targets.
    if (target.classList.contains('visually-hidden') || !target.checkVisibility()) return [];
    const { width, height } = area.getBoundingClientRect();
    // Less half a pixel, as browsers round.
    const isSmall = width < 43.5 || height < 43.5;
    return isSmall ? [`${target.tagName} "${target.textContent}": ${width} × ${height}`] : [];
  });
}

/** Runs in the page: whether nothing lies over the element. */
function isOnTop(element: Element): boolean {
  const { left, right, top, bottom } = element.getBoundingClientRect();
  // Inside a rounded corner too: its curve is 0.29 of the radius in from the corner, diagonally.
  // A pill's radius (9999px) is drawn as half its height, as browsers clamp it.
  const radius = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
  const inset = 2 + 0.3 * Math.min(radius, (right - left) / 2, (bottom - top) / 2);
  const points: [number, number][] = [
    [left + inset, top + inset],
    [left + inset, bottom - inset],
    [(left + right) / 2, (top + bottom) / 2],
  ];
  // What is on top may be inside it, as a row's picture: then nothing covers it either.
  return points.every(([x, y]) => element.contains(document.elementFromPoint(x, y)));
}
