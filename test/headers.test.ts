import { readFileSync } from 'node:fs';
import path from 'node:path';
import { securityHeaders } from '../deploy/headers';

const read = (file: string) => readFileSync(path.resolve(import.meta.dirname, '..', file), 'utf8');

describe('headers', () => {
  let headers: Record<string, string>;
  const policy = () => headers['Content-Security-Policy'] ?? '';

  describe('securityHeaders', () => {
    describe('when the page has no inline script', () => {
      beforeEach(() => {
        headers = securityHeaders('<script type="module" src="/a.js"></script>');
      });

      it("should only allow scripts of its own, and Google's sign-in", () => {
        expect(policy()).toContain("script-src 'self' https://accounts.google.com/gsi/client;");
      });
    });

    describe('when the page has an inline script', () => {
      beforeEach(() => {
        headers = securityHeaders('<script>alert(1)</script>');
      });

      it('should allow exactly that one', () => {
        // echo -n 'alert(1)' | openssl dgst -sha256 -binary | base64
        expect(policy()).toContain(
          "script-src 'self' 'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI=' https://accounts.google.com/gsi/client;",
        );
      });
    });

    describe('when it is the page of the app', () => {
      beforeEach(() => {
        headers = securityHeaders(read('index.html'));
      });

      it("should allow nothing unsafe but inline <style> tags, which Google's button needs", () => {
        const unsafe = policy()
          .split('; ')
          .filter((directive) => /unsafe|(^|\s)\*(\s|$)/.test(directive));

        expect(unsafe).toEqual([
          "style-src-elem 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
        ]);
      });

      it('should still refuse inline style attributes', () => {
        expect(policy().match(/style-src [^;]*/)?.[0]).toBe(
          "style-src 'self' https://accounts.google.com/gsi/style",
        );
      });

      it("should only load pictures from itself, TMDB, Open Library (with its archive.org redirects), Google accounts and YouTube's videos", () => {
        expect(policy()).toContain(
          "img-src 'self' data: https://image.tmdb.org https://covers.openlibrary.org https://archive.org https://*.us.archive.org https://lh3.googleusercontent.com https://i.ytimg.com;",
        );
      });

      it('should have no wildcard host but the servers of archive.org, for covers', () => {
        expect(policy().match(/\S*\*\S*/g)).toEqual(['https://*.us.archive.org']);
      });

      it("should allow Google's sign-in script and nothing else of Google's", () => {
        expect(policy()).toMatch(
          /script-src 'self' 'sha256-[^']+' https:\/\/accounts\.google\.com\/gsi\/client;/,
        );
      });

      it("should allow the styles, frame and requests of Google's sign-in, and YouTube's player without cookies", () => {
        expect([
          policy().match(/style-src [^;]*/)?.[0],
          policy().match(/frame-src [^;]*/)?.[0],
          policy().match(/connect-src [^;]*/)?.[0],
        ]).toEqual([
          "style-src 'self' https://accounts.google.com/gsi/style",
          'frame-src https://accounts.google.com/gsi/ https://www.youtube-nocookie.com',
          "connect-src 'self' https://accounts.google.com/gsi/",
        ]);
      });

      it("should let Google's sign-in popup answer", () => {
        expect(headers['Cross-Origin-Opener-Policy']).toBe('same-origin-allow-popups');
      });

      it('should be what the example server sends', () => {
        const sent = [...read('deploy/nginx.conf').matchAll(/add_header (\S+) "(.*)" always;/g)];

        expect(Object.fromEntries(sent.map(([, name, value]) => [name, value]))).toEqual(headers);
      });
    });
  });
});
