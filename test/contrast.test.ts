import { readFileSync } from 'node:fs';
import path from 'node:path';

type Colour = [red: number, green: number, blue: number, alpha: number];
type Tokens = Record<string, string>;

const css = readFileSync(path.resolve(import.meta.dirname, '../src/styles/tokens.css'), 'utf8');

function tokensOf(selector: string): Tokens {
  const start = css.indexOf(`${selector} {`);
  const block = css.slice(start, css.indexOf('\n}', start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2]]),
  );
}

const LIGHT = tokensOf(':root');
const THEMES = { light: LIGHT, dark: { ...LIGHT, ...tokensOf(":root[data-theme='dark']") } };

function parse(value: string | undefined): Colour {
  const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(value ?? '');
  if (hex) {
    const [red = 0, green = 0, blue = 0] = hex.slice(1).map((part) => parseInt(part, 16));
    return [red, green, blue, 1];
  }
  const numbers = /^rgba\(([^)]+)\)$/
    .exec(value ?? '')?.[1]
    ?.split(',')
    .map(Number);
  if (numbers?.length !== 4) throw new Error(`Not a colour: ${value}`);
  return numbers as Colour;
}

function over([r, g, b, alpha]: Colour, [r2, g2, b2]: Colour): Colour {
  const mix = (top: number, bottom: number) => top * alpha + bottom * (1 - alpha);
  return [mix(r, r2), mix(g, g2), mix(b, b2), 1];
}

function luminance(colour: Colour): number {
  const [r = 0, g = 0, b = 0] = colour
    .slice(0, 3)
    .map((part) => part / 255)
    .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Colour, b: Colour): number {
  const [dark = 0, light = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

/** The page at its plainest and at the strongest point of each blob. */
function pages(tokens: Tokens): Colour[] {
  return ['bg-1', 'bg-2'].flatMap((name) => {
    const base = parse(tokens[name]);
    const blobs = ['blob-1', 'blob-2', 'blob-3'];
    return [base, ...blobs.map((blob) => over(parse(tokens[blob]), base))];
  });
}

const on = (tokens: Tokens, surface: string) =>
  pages(tokens).map((page) => over(parse(tokens[surface]), page));

const worst = (tokens: Tokens, text: string, surfaces: Colour[]) =>
  Math.min(...surfaces.map((surface) => contrast(parse(tokens[text]), surface)));

describe('tokens.css', () => {
  describe.each(Object.entries(THEMES))('%s theme', (_theme, tokens) => {
    describe.each(['text', 'text-2', 'text-3', 'accent', 'danger'])('when --%s is on', (text) => {
      it('should meet AA on the page', () => {
        expect(worst(tokens, text, pages(tokens))).toBeGreaterThanOrEqual(4.5);
      });

      it.each(['glass', 'glass-strong', 'chip', 'bar-bg'])('should meet AA on --%s', (surface) => {
        expect(worst(tokens, text, on(tokens, surface))).toBeGreaterThanOrEqual(4.5);
      });
    });

    describe('when a badge is on a card or the page', () => {
      it('should meet AA', () => {
        const surfaces = [...on(tokens, 'glass-strong'), ...pages(tokens)].map((surface) =>
          over(parse(tokens['badge-bg']), surface),
        );

        expect(worst(tokens, 'badge-text', surfaces)).toBeGreaterThanOrEqual(4.5);
      });
    });

    describe('when the active tab is in the sidebar', () => {
      it('should meet AA', () => {
        const surfaces = on(tokens, 'bar-bg').map((bar) => over(parse(tokens['badge-bg']), bar));

        expect(worst(tokens, 'badge-text', surfaces)).toBeGreaterThanOrEqual(4.5);
      });
    });

    describe('when text is on the accent gradient', () => {
      it.each(['accent-grad-from', 'accent-grad-to'])('should meet AA at --%s', (end) => {
        expect(worst(tokens, 'on-accent', [parse(tokens[end])])).toBeGreaterThanOrEqual(4.5);
      });
    });
  });
});
