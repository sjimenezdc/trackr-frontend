import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import boundaries from 'eslint-plugin-boundaries';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** What each layer may import, besides its own folder (see trackr_frontend_architecture.md §3). */
const LAYERS = {
  app: ['pages', 'features', 'ui', 'api', 'lib'],
  pages: ['features', 'ui', 'api', 'lib'],
  features: ['ui', 'lib'],
  ui: ['lib'],
  api: ['lib'],
  lib: [],
};

const layer = (type) => ({ element: { type } });

export default tseslint.config(
  {
    ignores: [
      'dist/',
      'coverage/',
      'test-results/',
      'playwright-report/',
      'design/',
      '.context/',
      'src/api/generated/',
      // The Android project: Gradle files, and a copy of dist/ after `cap sync`.
      'android/',
    ],
  },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.strict],
    languageOptions: { globals: globals.browser },
  },

  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/vite-env.d.ts'],
    plugins: { boundaries },
    settings: {
      'import/resolver': { typescript: { project: './tsconfig.json' } },
      // Each page and each feature is a folder of its own, closed to the others.
      'boundaries/elements': [
        { type: 'app', pattern: 'src/app' },
        { type: 'pages', pattern: 'src/pages/*' },
        { type: 'features', pattern: 'src/features/*' },
        { type: 'ui', pattern: 'src/ui' },
        { type: 'api', pattern: 'src/api' },
        { type: 'lib', pattern: 'src/lib' },
      ],
    },
    rules: {
      'boundaries/no-unknown-files': 'error',
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          message:
            '{{ from.element.types.[0] }} must not import this from {{ to.element.types.[0] }}',
          policies: [
            ...Object.entries(LAYERS).flatMap(([from, targets]) =>
              targets.map((to) => ({ from: layer(from), allow: { to: layer(to) } })),
            ),
            // Features get their data as props, so they only need to know its shape.
            {
              from: layer('features'),
              allow: { to: layer('api'), dependency: { kind: 'type' } },
            },
          ],
        },
      ],
    },
  },

  // Only the API client talks to the network.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/api/**', '**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Use src/api.' },
        { name: 'XMLHttpRequest', message: 'Use src/api.' },
      ],
      'no-restricted-properties': [
        'error',
        ...['window', 'globalThis', 'self'].flatMap((object) =>
          ['fetch', 'XMLHttpRequest'].map((property) => ({
            object,
            property,
            message: 'Use src/api.',
          })),
        ),
      ],
    },
  },

  // These layers know nothing about routes.
  {
    files: ['src/{ui,api,lib}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react-router', 'react-router/*'], message: 'Routing belongs higher up.' },
          ],
        },
      ],
    },
  },

  // Test conventions (see ../trackr_testing_conventions.md)
  {
    files: ['**/*.test.{ts,tsx}'],
    extends: [vitest.configs.recommended],
    rules: {
      'vitest/valid-title': ['error', { mustMatch: { it: '^should ' } }],
      'vitest/require-top-level-describe': 'error',
      'vitest/no-standalone-expect': 'error',
    },
  },
);
