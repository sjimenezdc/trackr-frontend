import AxeBuilder from '@axe-core/playwright';
import { expect, openScreen, SCREENS, test } from './fixtures';

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];

test.describe('Accessibility', () => {
  for (const screen of SCREENS) {
    test.describe(screen.name, () => {
      for (const theme of ['light', 'dark'] as const) {
        for (const size of SIZES) {
          test.describe(`when it is ${theme} and ${size.width} px wide`, () => {
            test.beforeEach(async ({ page, api }) => {
              // Reduced motion, or it would measure colours in the middle of a transition.
              await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
              await page.setViewportSize(size);
              await openScreen(page, api, screen);
            });

            test('should break no rule of WCAG 2.2 AA', async ({ page }) => {
              const { violations } = await new AxeBuilder({ page })
                .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
                .analyze();

              expect(
                violations.map(({ id, nodes }) => [id, ...nodes.map(({ html }) => html)]),
              ).toEqual([]);
            });
          });
        }
      }
    });
  }
});
