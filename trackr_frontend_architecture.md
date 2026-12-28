# Trackr: Frontend Architecture

**Status:** Draft v1 · 2026-11-30, updated 2026-12-04 for design v3 and 2026-12-06 for sign-in
**Scope:** the Trackr website: home, search, title detail and library, signed in with Google or not, and
empty tabs.
**Related:** plans: [home page](.context/home-page.md), [v3's look](.context/v3-look.md),
[sign-in](.context/sign-in.md), [sessions](../backend/.context/sessions.md) · [design model](design/trackr-home-v3.html) ·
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
| Data | `fetch`, `AbortController` and one `useAsync` hook | Mostly reads; the few writes (your list, episodes) wait for the API |
| State | `useState`, URL, a session store and a theme store | Who is signed in and the theme are all that is shared |
| Sign-in | Google's sign-in script, loaded only when the sign-in panel opens | Its button gives an ID token, which the API turns into a session cookie |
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
| Seasons | Tabs (`tablist`, `tab`, `tabpanel`), one season at a time |
| Trailer sheet | A modal `<dialog>` (`showModal`): Tab stays inside, Escape closes it; the player an `<iframe>` |
| Details list | `<dl>` |
| Progress | `<progress>` with a label |
| Cover | `<img loading="lazy" width height alt>` |

## 3. Layers

```
  app        routes, shell, providers         knows every layer below
   │
  pages      one per route; reads the URL, loads data, picks a state to show
   │
  features   search · title · continue · feed · library
   │
  ui         Poster, Badge, Chip, EmptyState, icons   no API or routing knowledge
   
  api        fetch client, endpoint functions, generated types
  lib        useAsync, useDebounced, cache, theme, session, Google sign-in, formatting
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
├─ .context/                        plans: home-page.md, v3-look.md, sign-in.md (git-ignored)
├─ design/trackr-home-v3.html        reference only, never imported
├─ index.html
├─ vite.config.ts
├─ deploy/                           security headers, example of a production server
├─ e2e/                              Playwright
└─ src/
   ├─ app/        main.tsx, App.tsx, routes, CrashScreen, sessionStore, signIn and signInFlow,
   │              themeStore, shell/ (AppShell, TopBar, Account, TabNav, Footer)
   ├─ pages/      one folder each: home, search, title, feed, library, discover, lists, notFound
   ├─ features/
   │  ├─ search/    SearchForm, SearchLink, TypeFilter, SearchResults, RecentSearches
   │  ├─ title/     TitleLayout, TitleHeader, Score, Genres, Synopsis, Seasons, ListStatus (the tracking bar), ReadingPage, Rating, RatingStars, RatingParts (the stars under the bar)
   │  ├─ continue/  ContinueSection, ContinueCard
   │  ├─ library/   LibraryCard, LibraryGrid, LibraryShelves
   │  ├─ feed/      FeedPreview, feed.mock.ts
   │  └─ lists/     YourListsSection, ListBanner, ListHero, ListItems, ListRail, ListForm, ListStates, AddToList, AddToListSheet
   ├─ ui/         PageTitle, Poster, Badge, Section, EmptyState, ErrorState, Skeleton, icons/; button, panel, row (CSS)
   ├─ api/        client, catalog, entries, progress, ratings, lists, session, errorMessage, types, generated/ (git-ignored)
   ├─ lib/        useAsync, useDebounced, useTabTitle, cache, theme, session, sessionContext, google,
   │              recentSearches, highlight, mediaType, entryStatus, format, rating, listLimits
   └─ styles/     tokens.css, base.css
```

A component's `.module.css` and `.test.tsx` sit beside it. A page's own state lives in its folder:
`pages/search/resultsCache.ts` and `recentSearches.ts`, `pages/title/preview.ts`, `YourEntry` and
`useYourSeasons`. Pages can't import `app`, so they read who is signed in from `lib/sessionContext`, which
the app fills with its store.

## 5. Routes

| Path | Page | Tab | Data |
| :--- | :--- | :--- | :--- |
| `/` | Home: a link to search, Continue, Feed preview | Home | Signed in: `GET /v1/me/continue` |
| `/search?q=&type=` | Search: box, type, results or recent searches. Back button | Home | `GET /v1/search` |
| `/title/:titleId` | Title detail. Back button. Signed in: where it is on your list, your rating, episode checks, and Add to list | none | `GET /v1/titles/{titleId}`; signed in: `/v1/me/entries/{titleId}`, `/v1/me/progress/{titleId}`; `PUT`/`DELETE /v1/me/ratings/{titleId}`; `GET /v1/me/lists?titleId=`, `PUT /v1/me/lists/{listId}/items/{titleId}`, `POST /v1/me/lists` |
| `/feed` | Empty state | Feed | none |
| `/library?status=` | Your list as a shelf per status, with a bar that jumps to them; with a status, all of it as a grid, with "Load more". Signed out: an invitation to sign in | Library | Signed in: `GET /v1/me/entries`, once per status (`limit=20`) for the shelves, by activity (`sort=activity`) except Planned |
| `/discover` | Empty state | Discover | none |
| `/lists` | All your lists, newest change first, with "Load more" and New list. Back button. Signed out: an invitation to sign in | none | `GET /v1/me/lists` |
| `/lists/new`, `/lists/:listId/edit` | Make a list, or change, share or delete one. Back button | none | `POST /v1/me/lists`; `GET`/`PATCH`/`DELETE /v1/me/lists/{listId}` |
| `/lists/:listId` | One of your lists: its titles in order, Add (search), Reorder, notes, remove with Undo, Share when its link is on; your other lists beside it on wide screens. Back button | none | `GET /v1/me/lists/{listId}`, `GET /v1/me/lists`; `PUT`/`DELETE /v1/me/lists/{listId}/items/{titleId}`; `GET /v1/search` |
| `/l/:token` | A list read by its link, by anyone: read-only, the owner's first name, no statuses or ratings, `noindex` | none | `GET /v1/shared-lists/{token}` |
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
- **Writes** (status on the list, episodes) disable their control until the API answers, then show what it
  answered, loading again what the change can affect elsewhere. Only a tapped episode check shows its new
  state while it saves; if the API refuses, it goes back, with the reason and Try again under its row.

- **Trailers.** The title page loads `GET /v1/titles/{titleId}/videos` (`useTitleVideos`, again when the
  website's language changes, as the order depends on it) and passes the list to `TrailerButton`, which
  groups it (trailers, Shorts, the rest) and opens `TrailerSheet`. YouTube's player and pictures load
  only once the sheet is open, and closing the sheet removes the frame, which stops the video.

If much more shared or cached data arrives, reconsider a data library.

### Sign-in and the session

```
Sign in ─► Google's button ─► ID token ─► POST /v1/sessions ─► cookie __Host-trackr_session
                                                                 (HttpOnly: scripts can't read it)
load ─► GET /v1/me ─► 200: signed in as { id, name, picture }    every request: the browser sends
                      401: signed out                            the cookie; no Authorization header
any 401 ─► GET /v1/me again ─► 401: signed out, same page
Sign out ─► DELETE /v1/sessions/current ─► signed out
```

- **The session is a cookie** the API sets: `HttpOnly`, `Secure`, `SameSite=Lax`, for this origin only. It
  ends 30 days after it was last used, and 180 days after signing in at most. The website never holds a
  token: Google's ID token goes to the API once and is dropped.
- **The session store** (`lib/session.ts`, one instance in `app/sessionStore.ts`) says what the API
  answered: `unknown` until `GET /v1/me` answers on load, then `signedOut` or `signedIn` with the user. While
  it is unknown, the account button shows nothing and the pages their skeletons, so "Sign in" never flashes.
- **The sign-in flow** (`app/signInFlow.ts`) loads Google only when the sign-in panel opens, starts the
  session, checks it on load, and signs out. An older answer can never overwrite a newer one.
- **A 401** from any request may mean the session ended. The flow asks `GET /v1/me` again (once, however many
  401s came) and signs out only if it agrees: the page stays where it was, in its signed-out state.
- **Signing out** waits for the API. If it fails, you stay signed in, as the cookie still is, and the menu
  says so. Google is told not to sign in again without asking.
- **What is loaded** for a user is keyed by their id: after signing out, or as someone else, nothing of it
  is shown again.

### States

| State | Shown |
| :--- | :--- |
| Loading | Skeletons with the final size, so the page doesn't jump. A title from the results shows what the result knew |
| Empty | A sentence and, if useful, a link. Search with an empty box: recent searches |
| 400 (bad id) and 404 | Not found, with a link home |
| 401 | The session is checked again; if it ended, the signed-out state of the same page |
| 429 | "Too many searches, wait a moment", with retry |
| Other errors | Message and retry |
| Render crash | Error boundary around the page; navigation stays usable |

## 7. Signed-in and signed-out rules

Signed out, the website works for everything public. Signing in adds what is yours.

| In the mock | Signed out | Signed in |
| :--- | :--- | :--- |
| Continue | Empty state with Sign in | The series you are watching that have an episode next |
| Feed preview | Fixed mock, labelled "Preview", with no working actions | Same |
| Library tab | Empty state with Sign in | Your list, a shelf per status |
| Feed, Discover tabs | Empty states | Same |
| Avatar | Sign in button, opening a panel with Google's button | Your picture or initial, opening a menu with your name and Sign out |
| Notifications, profile sheet | Not rendered | Not rendered |
| Track, wishlist | Not rendered | A title's tracking bar: one-tap add buttons, or the status pill (with "Remove from library", which can be undone), progress and the next action |
| Episode checks | Not rendered; a line says what signing in adds | A check per aired episode, the counts on each season's tab, Mark all, and Up next |
| My rating | Not rendered | Once finished (Completed or Repeating): five stars with halves under the tracking bar and the rating ("4,5"), "How was it?" when just completed here, ⋯ for stars for each part of the kind; "★ 4,5" on Library covers |
| Progress slider, notes, Resume | Not rendered | Not rendered |
| "Search titles, authors, directors…" | "Search titles…": the backend searches names only | Same |
| Light and dark theme | Kept | Kept |

Without a Google client id (`VITE_GOOGLE_CLIENT_ID`) sign-in is not offered at all, and the signed-out
states say what will show up instead of inviting to sign in.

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
| Browser | critical path, sign-in, widths, axe | A fake API, with sessions in a real cookie, and a fake Google script: no database, TMDB or Google |

Tests follow `../trackr_testing_conventions.md`, with `vi` in place of `jest`.

## 12. Security and licensing

- No secrets in the frontend; every `VITE_*` value is public, the Google client id too.
- Production sends a Content Security Policy ([deploy/headers.ts](deploy/headers.ts)). Images: self,
  `https://image.tmdb.org` and Google's profile pictures. Google's sign-in script, styles and frame, and
  nothing else of Google's. Trailers: frames from `https://www.youtube-nocookie.com` (YouTube's player
  without its tracking cookies) and pictures from `https://i.ytimg.com`, only inside the open trailer
  sheet. The inline theme script needs a hash.
- The session is a cookie that scripts can't read, so script on the page can't take it. The API refuses
  changes sent with it from other sites (`Sec-Fetch-Site`, `Origin`), on top of `SameSite=Lax`.
- The shell shows the TMDB notice and logo, as `../trackr_data_architecture.md` §11 requires. The logo
  is still missing: it must be downloaded from TMDB.
- The browser stores only the theme and the last 8 searches, in `localStorage`. Nothing of it is sent
  anywhere, and the page works when storage is blocked. Nothing about who is signed in is stored there.

## 13. Later

Feed, discover, profile, notes, progress of books and manga. Sorting the Library by rating. Server rendering only
if public title pages must be indexed. If a phone app follows, move the generated API client to a
shared package; components will not be shared.
