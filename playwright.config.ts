import { defineConfig, devices } from '@playwright/test';

// Not the ports of the dev server and the preview, so it never tests another build.
const port = 4174;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // More make a computer so busy that timing tests fail.
  workers: 4,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  // The browser's language decides where to watch is shown for (US): the same on every machine.
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure', locale: 'en-US' },
  projects: [
    // The Chrome that is already installed. The other two are downloaded by Playwright.
    { name: 'chromium', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  // The production build, with the headers of production.
  webServer: {
    command: `npm run build && npm run preview -- --port ${port} --strictPort`,
    // A client id of its own, so the build never depends on someone's .env.local. Google itself
    // is faked in the tests: see e2e/signIn.spec.ts.
    // Two languages, as e2e/fixtures.ts's LANGUAGES, so the account menu offers the choice.
    env: {
      VITE_GOOGLE_CLIENT_ID: 'e2e-test.apps.googleusercontent.com',
      VITE_CATALOG_LANGUAGES: 'en-US,es-ES',
    },
    port,
    timeout: 120_000,
    reuseExistingServer: false,
  },
});
