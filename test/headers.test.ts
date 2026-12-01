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

      it('should only allow scripts of its own', () => {
        expect(policy()).toContain("script-src 'self';");
      });
    });

    describe('when the page has an inline script', () => {
      beforeEach(() => {
        headers = securityHeaders('<script>alert(1)</script>');
      });

      it('should allow exactly that one', () => {
        // echo -n 'alert(1)' | openssl dgst -sha256 -binary | base64
        expect(policy()).toContain(
          "script-src 'self' 'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI=';",
        );
      });
    });

    describe('when it is the page of the app', () => {
      beforeEach(() => {
        headers = securityHeaders(read('index.html'));
      });

      it('should allow nothing unsafe', () => {
        expect(policy()).not.toMatch(/unsafe|\*/);
      });

      it('should only load pictures from itself and TMDB', () => {
        expect(policy()).toContain("img-src 'self' data: https://image.tmdb.org;");
      });

      it('should be what the example server sends', () => {
        const sent = [...read('deploy/nginx.conf').matchAll(/add_header (\S+) "(.*)" always;/g)];

        expect(Object.fromEntries(sent.map(([, name, value]) => [name, value]))).toEqual(headers);
      });
    });
  });
});
