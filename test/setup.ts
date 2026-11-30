import '@testing-library/jest-dom/vitest';

// jsdom has no media queries. Set here and not in beforeEach, because the app's theme reads it
// as soon as it is imported.
window.matchMedia ??= () =>
  ({ matches: false, addEventListener: () => {} }) as unknown as MediaQueryList;

// Tests never use the real network. A test that needs a reply stubs fetch itself.
beforeEach(() => {
  vi.stubGlobal('fetch', (input: unknown) => {
    throw new Error(`Unexpected request in a test: ${String(input)}`);
  });
});

// jsdom has no layout, so it can't scroll.
beforeEach(() => {
  vi.stubGlobal('scrollTo', () => {});
});
