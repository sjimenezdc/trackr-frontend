# Trackr frontend

The Trackr website, built with React and native HTML elements. The architecture is in
[trackr_frontend_architecture.md](trackr_frontend_architecture.md) and the design model in
[design/trackr-home-v2.html](design/trackr-home-v2.html).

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
