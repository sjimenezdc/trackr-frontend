import { readFileSync } from 'node:fs';
import path from 'node:path';
import { THEME_KEY } from '../src/lib/theme';

describe('index.html', () => {
  describe('pre-paint script', () => {
    let script: string;

    const run = () => new Function(script)() as unknown;
    const system = (dark: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: dark }));
    const applied = () => document.documentElement.dataset.theme;

    beforeEach(() => {
      const html = readFileSync(path.resolve(import.meta.dirname, '../index.html'), 'utf8');
      script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
      localStorage.clear();
      delete document.documentElement.dataset.theme;
    });

    describe.each([
      ['nothing is stored and the system is dark', null, true, 'dark'],
      ['nothing is stored and the system is light', null, false, 'light'],
      ['light is stored and the system is dark', 'light', true, 'light'],
      ['dark is stored and the system is light', 'dark', false, 'dark'],
      ['something else is stored and the system is dark', 'purple', true, 'dark'],
    ])('when %s', (_label, stored, dark, expected) => {
      beforeEach(() => {
        if (stored) localStorage.setItem(THEME_KEY, stored);
        system(dark);
      });

      it(`should apply ${expected}`, () => {
        run();

        expect(applied()).toBe(expected);
      });
    });

    describe('when the storage is blocked', () => {
      beforeEach(() => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
          throw new DOMException('Blocked', 'SecurityError');
        });
        system(true);
      });

      it('should follow the system', () => {
        run();

        expect(applied()).toBe('dark');
      });
    });
  });
});
