import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { securityHeaders } from './deploy/headers.ts';

// The browser only ever talks to its own origin, here and in production, so the API needs no CORS.
const proxy = { '/v1': 'http://localhost:3000' };

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy },
  preview: { proxy, headers: securityHeaders(readFileSync('index.html', 'utf8')) },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['{src,test}/**/*.test.{ts,tsx}'],
    setupFiles: ['test/setup.ts'],
    restoreMocks: true,
    unstubGlobals: true,
    // Never the developer's .env.local: tests see the same sign-in and languages wherever they run.
    env: {
      VITE_GOOGLE_CLIENT_ID: 'unit-test.apps.googleusercontent.com',
      VITE_CATALOG_LANGUAGES: 'en-US,es-ES',
    },
  },
});
