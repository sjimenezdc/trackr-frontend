import '@testing-library/jest-dom/vitest';

// jsdom has no media queries. Set here and not in beforeEach, because the app's theme reads it
// as soon as it is imported.
window.matchMedia ??= () =>
  ({ matches: false, addEventListener: () => {} }) as unknown as MediaQueryList;

// jsdom has no modal dialogs: open and close are enough, with the close event the browser sends.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  if (!this.open) return;
  this.open = false;
  this.dispatchEvent(new Event('close'));
};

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
