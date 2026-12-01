# Trackr frontend

The Trackr website, built with React and native HTML elements. The architecture is in
[trackr_frontend_architecture.md](trackr_frontend_architecture.md) and the design model in
[design/trackr-home-v3.html](design/trackr-home-v3.html).

## First run

Requires Node 24.15 or newer. The backend must be in `../backend`.

```bash
npm install
npm run dev        # http://localhost:5173
```

The dev server passes `/v1` requests on to the API at http://localhost:3000, so start it too
(`npm run dev` in `../backend`). The API's types are generated from `../backend/openapi/` by
`npm run openapi:types`, which `typecheck` and `build` run by themselves.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build      # production files in dist/
```

### Browser tests

```bash
npx playwright install firefox webkit   # once; Chromium uses the Chrome that is installed
npm run test:e2e                        # or: npm run test:e2e -- --project=chromium
```

They build the website and test it with the headers of production. The API is faked, so they need no
backend and write nothing.

## Production

`npm run build` writes the website to `dist/`. The server in front of it must:

- answer every address that isn't a file with `index.html`;
- pass `/v1/` on to the API, so that both share one origin. Behind it, set the API's `TRUST_PROXY_HOPS`;
- send the headers of [deploy/headers.ts](deploy/headers.ts).

[deploy/nginx.conf](deploy/nginx.conf) does all three. Changing the inline script of `index.html` changes
the policy's hash, and a test fails until that file has the new one. `npm run preview` serves `dist/` on
http://localhost:4173 with the same headers.
