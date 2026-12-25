import { createHash } from 'node:crypto';

/**
 * The headers that the production server must send with every page. `npm run preview` sends them
 * too, so that a page they break is noticed here first.
 */
export function securityHeaders(html: string): Record<string, string> {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    ([, code = '']) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
  );
  const policy = {
    'default-src': ["'none'"],
    // Google's sign-in: its script, its button's styles and frame, and its requests. Exactly what
    // its documentation lists, and nothing else of Google's.
    'script-src': ["'self'", ...scripts, 'https://accounts.google.com/gsi/client'],
    'style-src': ["'self'", 'https://accounts.google.com/gsi/style'],
    // Google's button also adds an inline <style> copy of its styles, and without it the button
    // is a page-sized logo. A hash would break whenever Google changes them, so <style> tags may
    // be inline. style="…" attributes still may not (style-src above). See .context/sign-in.md.
    'style-src-elem': ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style'],
    // Google's sign-in, and trailers: YouTube's player without its tracking cookies (trailers.md D9).
    // The page itself loads nothing from YouTube; only the open trailer sheet does.
    'frame-src': ['https://accounts.google.com/gsi/', 'https://www.youtube-nocookie.com'],
    // data: is for the empty icon in index.html. TMDB's and Open Library's for covers (books are
    // Open Library's), Google's for the pictures of signed-in users. Open Library's covers redirect
    // to archive.org, then to one of its servers (ia800404.us.archive.org), and every step of a
    // redirect must be allowed. YouTube's for the pictures of a title's videos, in the open trailer sheet.
    'img-src': [
      "'self'",
      'data:',
      'https://image.tmdb.org',
      'https://covers.openlibrary.org',
      'https://archive.org',
      'https://*.us.archive.org',
      'https://lh3.googleusercontent.com',
      'https://i.ytimg.com',
    ],
    'connect-src': ["'self'", 'https://accounts.google.com/gsi/'],
    'base-uri': ["'none'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };

  return {
    'Content-Security-Policy': Object.entries(policy)
      .map(([directive, sources]) => [directive, ...sources].join(' '))
      .join('; '),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), geolocation=(), microphone=()',
    // Google's sign-in popup must be able to answer the page that opened it.
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  };
}
