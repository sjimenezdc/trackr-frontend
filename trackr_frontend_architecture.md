# Trackr: Frontend Architecture

**Status:** Draft v1 · 2026-11-30, updated 2026-12-04 for design v3
**Scope:** the signed-out Trackr website: home, search, title detail and empty tabs.
**Related:** plans: [home page](.context/home-page.md), [v3's look](.context/v3-look.md) · [design model](design/trackr-home-v3.html) ·
`../trackr_backend_architecture.md` · `../trackr_testing_conventions.md`

## 1. Principles

1. **Native first.** Use what React and the browser provide before adding a package. No UI kit, CSS
   framework, state library, data-fetching library or icon package.
2. **The API contract is the backend's.** Types are generated from `../backend/openapi/openapi.yaml`.
3. **The URL is state.** Search text, filter and current title live in the URL, so reload, back and
   sharing work.
4. **Mobile first.** Base styles target a phone; wider layouts are added with `min-width` queries.
5. **No pretend data.** A screen shows real API data, an empty state, or a block labelled as a preview.

## 2. Stack

| Concern | Choice | Why |
| :--- | :--- | :--- |
| UI | React 19, TypeScript strict | Function components and hooks |
| Build and dev server | Vite | Includes the dev proxy to the API |
| Routing | `react-router` | The only runtime package besides React. Matching, links, history and scroll restoration are easy to get wrong by hand |
| Styling | CSS Modules and CSS custom properties | Both work without a runtime; the mock's tokens carry over |
| Data | `fetch`, `AbortController` and one `useAsync` hook | Only reads so far, on three screens |
| State | `useState`, URL, one theme context | Nothing else is shared |
| Icons | Inline SVG components | Copied from the mock |
| API types | `openapi-typescript` (dev only) | Same tool the backend uses |
| Unit and component tests | Vitest and Testing Library | Follows the backend's `describe` / `when` / `should` structure |
| Browser tests | Playwright, with axe | Layout and accessibility need a real browser |
| Runtime for tools | Node 24 | Same as the backend |

### Native elements

| Need | Element |
| :--- | :--- |
| Navigation | `<nav>`, with links, so middle click and copy link work |
| Search | `<form role="search">` with `<input type="search">` |
| Media type filter | `<fieldset>` with radio inputs styled as chips |
| Rows and grids | `<ul>` / `<li>`, CSS scroll snap and grid |
| Card | `<article>` with one link; no clickable `<div>` as in the mock |
| Synopsis "more" | `<details>` |
| Seasons | `<details>` per season |
| Details list | `<dl>` |
| Progress | `<progress>` with a label |
| Cover | `<img loading="lazy" width height alt>` |

## 3. Layers

```
  app        routes, shell, providers         knows every layer below
   │
  pages      one per route; reads the URL, loads data, picks a state to show
   │
  features   search · title · continue · feed
   │
  ui         Poster, Badge, Chip, EmptyState, icons   no API or routing knowledge
   
  api        fetch client, endpoint functions, generated types
  lib        useAsync, useDebounced, cache, theme, formatting
```

| From ↓ may import → | app | pages | features | ui | api | lib |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: |
| **app** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **pages** | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ |
| **features** | ❌ | ❌ | own feature only | ✅ | types only | ✅ |
| **ui** | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ |
| **api** | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| **lib** | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

ESLint (`eslint-plugin-boundaries`) enforces the table. Each page and each feature is a folder of its own,
and can't import another one. It also refuses files outside these folders, network calls outside `api`, and
`react-router` in `ui`, `api` and `lib`. Only pages load data.
Feature components receive it as props, which keeps them testable without network fakes.

## 4. Folder structure

```
frontend/
├─ .context/                        plans: home-page.md, v3-look.md (git-ignored)
├─ design/trackr-home-v3.html        reference only, never imported
├─ index.html
├─ vite.config.ts
├─ deploy/                           security headers, example of a production server
├─ e2e/                              Playwright
└─ src/
   ├─ app/        main.tsx, App.tsx (routes), shell/ (AppShell, TopBar, TabNav, Footer)
   ├─ pages/      one folder each: home, search, title, feed, library, discover, notFound
   ├─ features/
   │  ├─ search/    SearchForm, SearchLink, TypeFilter, SearchResults, RecentSearches
   │  ├─ title/     TitleLayout, TitleHeader, Score, Genres, Synopsis, Credits, Seasons
   │  ├─ continue/  ContinueSection, ContinueCard
   │  └─ feed/      FeedPreview, feed.mock.ts
   ├─ ui/         PageTitle, Poster, Badge, Section, EmptyState, ErrorState, Skeleton, icons/; button, panel, row (CSS)
   ├─ api/        client.ts, catalog.ts, errorMessage.ts, generated/ (git-ignored)
   ├─ lib/        useAsync, useDebounced, useTabTitle, cache, theme, recentSearches, highlight, mediaType, format
   └─ styles/     tokens.css, base.css
```

A component's `.module.css` and `.test.tsx` sit beside it. A page's own state lives in its folder:
`pages/search/resultsCache.ts` and `recentSearches.ts`, `pages/title/preview.ts`.

## 5. Routes

| Path | Page | Tab | Data |
| :--- | :--- | :--- | :--- |
| `/` | Home: a link to search, Continue, Feed preview | Home | none |
| `/search?q=&type=` | Search: box, type, results or recent searches. Back button | Home | `GET /v1/search` |
| `/title/:titleId` | Title detail. Back button | none | `GET /v1/titles/{titleId}` |
| `/feed` | Empty state | Feed | none |
| `/library` | Empty state | Library | none |
| `/discover` | Empty state | Discover | none |
| `*` | Not found | none | none |

Titles of all types share one page. The badge and the blocks shown depend on `mediaType` and on which
fields are present. Labels: `movie` is Film, `tv` is Series, `book` is Book, `anime` is Anime,
`manga` is Manga.

## 6. Data flow

```
text box ── useDebounced (300 ms) ──► URL (?q, ?type) ◄── Enter, ✕, type filter, recent search
                                         │ read by SearchPage
    ┌────────────────────────────────────┘
    ▼
useAsync ──► api/catalog.ts ──► api/client.ts ──► fetch /v1/search
    │                                              │ dev: Vite proxy ► localhost:3000
    ▼                                              │ prod: same origin, reverse proxy
 idle | loading | success | error
    │
    ▼
SearchResults (props only)
```

- **Same origin.** The browser always calls `/v1/...`. The backend needs no CORS and the bundle holds
  no API address or key.
- **Client.** One function builds the URL, accepts an `AbortSignal`, reads `problem+json` and throws
  `ApiError { status, problem }`. Network failure and non-JSON replies also become `ApiError`.
- **`useAsync`.** Runs a loader when its key changes, aborts the previous call, and exposes `retry`.
  A late reply can never replace a newer one. With a cache, it returns what it knows from the first
  render on: search keeps its last 20 results for 5 minutes, so Back shows them in the same place.
- **Search cost.** Search can call TMDB and write to the catalogue when local results are few. Home
  only links to the search page, which searches while typing, after 300 ms and from 2 characters.
- **Opening a title.** A result's link passes what it knows (id, type, name, year, cover) in the
  history state. The title page checks it, shows it at once, and replaces it with the loaded title.
  Opened directly, it shows a skeleton in the banner's shape.
- **Text from the API** is rendered as text. `dangerouslySetInnerHTML` is not used.

When writes or shared cached data arrive (sign-in and lists), reconsider a data library.

### States

| State | Shown |
| :--- | :--- |
| Loading | Skeletons with the final size, so the page doesn't jump. A title from the results shows what the result knew |
| Empty | A sentence and, if useful, a link. Search with an empty box: recent searches |
| 400 (bad id) and 404 | Not found, with a link home |
| 429 | "Too many searches, wait a moment", with retry |
| Other errors | Message and retry |
| Render crash | Error boundary around the page; navigation stays usable |

## 7. Signed-out rules

There is no user, session or token in this version.

| In the mock | Signed-out version |
| :--- | :--- |
| Continue | Section with an empty state. `ContinueCard` exists and is fed `[]` |
| Feed preview | Fixed mock, labelled "Preview", with no working actions |
| Feed, Library, Discover tabs | Empty states |
| Notifications, avatar, profile sheet | Not rendered |
| Progress slider, episode checks, notes, my rating, Track, Resume, wishlist | Not rendered |
| "Search titles, authors, directors…" | "Search titles…": the backend searches names only |
| Light and dark theme | Kept |

The mock also shows public data the backend doesn't store yet: genres, score, runtime, cast and
crew, and seasons. Each block appears only when its data does. Backend plan `title-details.md` (B2 to B8) adds them.

## 8. Styling and theme

- `styles/tokens.css` takes the mock's colour tokens, and adds spacing, radius and type scales.
- Theme is `data-theme` on `<html>`. It follows the OS until the user toggles it; the choice is kept in
  `localStorage` (guarded, as it can throw). A small inline script in `index.html` sets it before paint.
- The mock's phone frame and side panel are presentation only and are not built.
- Blur is expensive on phones, so `backdrop-filter` is used only on the top bar and navigation. Cards
  use the translucent colour without blur.
- Posters use `coverUrl` at 2:3. A missing or broken image falls back to a gradient chosen from the
  title id, with the name over it.
- Films and series have a wide banner above the name, as in the design. Until the API has backdrops,
  it is the portrait cover cropped from its upper part. On desktop they keep the poster column. Books,
  anime and manga keep the poster beside the text.
- `prefers-reduced-motion` turns off transforms and transitions.

## 9. Responsive layout

The model is a phone screen. The wider layouts below are our extension of it, with the sidebar taken
from the earlier `5-web-dashboard.png`.

| | Phone (base) | Tablet (`40rem`+) | Desktop (`64rem`+) |
| :--- | :--- | :--- | :--- |
| Navigation | Floating bottom bar | Floating bottom bar, max 28rem, centred | Left sidebar, sticky |
| Top bar | Brand, or Back on search and title pages; theme | Same | Back if any, theme; brand moves to the sidebar |
| Gutter | 1.25rem | 2rem | 2.5rem, content max 75rem |
| Continue, Feed | Horizontal scroll with snap | Horizontal scroll | Wrapping grid |
| Search results | One list | One list, max 45rem | One list, max 45rem |
| Detail header | Poster 132px beside text | Poster 180px beside text | Poster 240px in its own column, sticky |
| Detail header, films and series | Banner 158px above the text | Banner 224px above the text | Same as the others |
| Detail panels | One column | One column | Beside the poster column |

Rules:

- One set of components. Layout changes in CSS only; no user-agent or width checks in JavaScript.
- `TabNav` is one `<nav>` in the DOM, restyled per breakpoint.
- Checked at 320, 390, 768, 1024 and 1440 px, with no horizontal page scroll at any of them.
- Container queries where a component's size depends on its slot rather than the screen.
- `100dvh`, and `env(safe-area-inset-*)` under the bottom bar.
- Touch targets are at least 44 by 44 px. The mock's 38 px icon buttons grow.
- Hover effects only inside `@media (hover: hover)`.
- Search inputs are at least 16px, or iOS zooms on focus.
- Content still works at 200% browser zoom.

## 10. Accessibility

WCAG 2.2 AA is the target. Skip link, landmarks, one `h1` per page, visible focus, `aria-current` on
the active tab, results count announced in a polite live region, focus moved to the `h1` on route
change (not while typing in search, nor when the new page gave it to something of its own: the search
page opened empty gives it to the box). The skip link moves the focus without adding a page to the
history. Searched words are marked by colour and underline. Some mock colours, such as light `--text-3`, are too faint for
small text and are adjusted.

## 11. Testing

| Kind | Covers | Fakes |
| :--- | :--- | :--- |
| Unit | client, hooks, formatting | `fetch` stub, fake timers |
| Component | features and ui, by role and name | props |
| Page | URL to screen, all states | `api/catalog` module |
| Browser | critical path, widths, axe | API replies stubbed, so no database or TMDB |

Tests follow `../trackr_testing_conventions.md`, with `vi` in place of `jest`.

## 12. Security and licensing

- No secrets in the frontend; every `VITE_*` value is public.
- Production sends a Content Security Policy. Images: self and `https://image.tmdb.org`. The inline
  theme script needs a hash.
- The shell shows the TMDB notice and logo, as `../trackr_data_architecture.md` §11 requires. The logo
  is still missing: it must be downloaded from TMDB.
- The browser stores only the theme and the last 8 searches, in `localStorage`. Nothing of it is sent
  anywhere, and the page works when storage is blocked.

## 13. Later

Sign-in and lists, then: real Continue data, feed, library, discover, profile. Server rendering only
if public title pages must be indexed. If a phone app follows, move the generated API client to a
shared package; components will not be shared.
