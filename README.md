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

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build      # production files in dist/
```
