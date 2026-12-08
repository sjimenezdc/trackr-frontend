# Agent instructions: Trackr frontend

Read these before changing code. They are the source of truth:

- Architecture, layers, folder structure: `trackr_frontend_architecture.md`
- **Testing rules (mandatory):** `../trackr_testing_conventions.md`, with `vi` in place of `jest`
- Design model: `design/trackr-home-v3.html` (reference only, never imported)
- API contract: `../backend/openapi/`
- **Plans (how to write and follow them):** `../trackr_plan_conventions.md`; plans live in `.context/`

## Rules

1. **Native first.** Use React, HTML and CSS before adding a package. No UI kit, CSS framework, state
   library or data-fetching library. Ask before adding any dependency.
2. **Layers.** `app` → `pages` → `features` → `ui`, with `api` and `lib` below. Only pages load data;
   features and ui get it as props.
3. **Semantic elements.** Links navigate and buttons act; never a clickable `<div>`.
4. **Mobile first.** Base styles are for phones; wider layouts use `min-width` queries. Layout changes in
   CSS only, never from JavaScript.
5. **Types come from the API spec.** Never write API types by hand.
6. **No pretend data.** Real data, an empty state, or a block labelled as a preview.
7. **Tests** follow the conventions exactly: `describe(<subject>)` → `describe(<function>)` →
   `describe('when …')` with setup in `beforeEach` → `it('should …')` with only the call and the `expect`s.
   Find elements by role and name.
8. **No secrets.** Everything in the bundle is public.

## Before finishing a change

`npm run typecheck && npm run lint && npm test` must pass, and `npm run test:e2e` if the change can be
seen. Check screens at 390, 768 and 1440 px, in light and dark.
