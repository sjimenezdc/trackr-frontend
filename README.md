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

### Sign-in

Sign-in uses Google. Put the same web client id as the API's `GOOGLE_CLIENT_IDS` in `.env.local`
(git-ignored), then restart `npm run dev`:

```bash
VITE_GOOGLE_CLIENT_ID=1234-abc.apps.googleusercontent.com
```

Google's console must list `http://localhost:5173` among the client's authorised JavaScript origins.
Without a client id the website works signed out, and doesn't offer to sign in.

Signing in starts a session on the API, kept in a cookie that scripts can't read: you stay signed in
across reloads and tabs until you sign out, or don't use Trackr for 30 days. The API needs its
migrations run (`npm run db:migrate` in `../backend`).

### Languages

Titles can come in more than one language when the API lists them in its `CATALOG_LANGUAGES`. List the
same ones, the default first, in `.env.local`, then restart `npm run dev`:

```bash
VITE_CATALOG_LANGUAGES=en-US,es-ES
```

With two or more, the account menu offers them, each named in itself ("English", "Español"); choosing one
saves it to the account and shows the page again in it: the titles, and the website's own words (its
menus, buttons, messages, dates and numbers), which are in English and Spanish. Signed out, both come in the
browser's language when the API has it. Unset, the website lists `en-US` only and offers no choice.

The website's words are in `src/lib/words/`: `en.ts` is the source, and each word goes in `es.ts` too
(TypeScript asks for it). Components take them from `useWords()`, never as text of their own. A unit test
fails on a Spanish word left the same as the English, and `e2e/languageSweep.spec.ts` on English left on
any page in Spanish.

## Title pages

A title's page shows what the API knows, and leaves out what it doesn't. Every title has a header (name,
type, original name when it differs, year, creators, score and genres) and its synopsis; a series also shows
its seasons and episodes. The cast isn't shown, though the API has it.

A series' seasons are tabs ("S1", "S2"…, "Specials"), one season shown at a time: signed in, the one with your
next episode, else the last you watched in, else Season 1. Each episode is one row, with its date and length;
one not out yet shows its date ("Tomorrow", "Jan 12, 2027", "Date TBA") instead of a check. Signed in, each
tab counts the aired episodes watched ("3/8", or ✓), the season shows a bar and "Mark all 8", and the season
with your next episode shows it as Up next with ✓ Watched. A long season lists three episodes (those after Up
next, or the first), then "Show all 8 episodes". A change shows on what you tapped; if it fails, the reason
and Try again show there.

Signed in, a title is tracked in one bar under its header. Not on your list, the bar adds it with one tap:
"Start reading" or "Want to read" for a book or manga, "Start watching" or "Want to watch" for a series or
anime, each with "Already finished? Mark as finished" under the bar, and "Mark as watched" or "Want to watch"
for a film. On your list, the bar shows the status as a pill (choose another, or "Remove from library"), how
far you are ("3 / 62" episodes, "p. 120 / 640"), and the next thing to do: "✓ E4" marks the next episode of a
series, + opens a book's page field, "Start" or "Resume" puts a planned or paused series in progress. Removing
can be undone while you stay on the page: Undo puts back the status, the dates, the notes, the rating and a
book's page. Watched episodes are never removed.

Under the bar, a title you have finished (Completed or Repeating) can be rated in five stars, with halves: a
star gives that many, and tapping the last full star again takes its half (saved as 1 to 10). Until then
there are no stars; a rating kept from an earlier finish stays on its Library cover and shows here again once
the title is finished. Closed, the panel is one line: the stars, the rating ("4,5", always with a comma) and ⋯ (on the
narrowest screens the number goes and the half star shows it). When you complete a title on its page (the
status, the last episode or page, or "Mark as watched"), it asks "How was it?" once, over the stars. ⋯ opens
stars for each part that fits the kind: a film's story, acting, visuals and music; a series' story,
characters, pacing and ending; an anime's story, characters, visuals, pacing and ending; a book's writing,
characters, story, pacing and ending; a manga's art, story, characters, pacing and ending. Parts need the
overall rating first, and the overall rating stays what you gave: no average of the parts is shown. Under
them, "Clear" removes the rating.

A book's header adds the typical number of pages across its editions ("1876 · Leo Tolstoy · 660 pages") and,
for a book in a series, a line under the name: "Book 1 of the Dune series", or "Part of the Dune series"
without a position. Signed in, a book on your list shows the page you are on in the bar, and + opens the
page field with the pages of your own edition. The API knows more about books (editions, readers, characters, places, other names, Wikipedia):
the website doesn't show it yet.

A film, series or anime has "Where to watch", also signed out: one bar under the tracking bar with a button for
the first service that streams it ("Watch on Netflix ↗"), "+6" opening the others and "Rent or buy" in a list
under it, and the country as a code chip ("US"). Each goes to the title's own page on the service when Wikidata
knows it, else to TMDB's page for the country, which links on to every service. The country chip is a select:
at first the one in the browser's language (`es-ES` is Spain), else the United States; another choice is
remembered in this browser (`trackr-country`). "Availability from JustWatch",
linking to justwatch.com, is always under it, as TMDB's terms ask.

A film, series or anime with videos on YouTube has "▶ Trailer" under its genres, with how many videos there
are ("4 videos"); "▶ Shorts" when it has only vertical videos, "▶ Videos" when it has neither. It opens a
sheet, the whole screen on a phone and a dialog from 64rem, that plays the first trailer at once in
YouTube's player without cookies (`youtube-nocookie.com`), in the website's language. Under the player: the
trailers and teasers as rows (YouTube's picture, name, kind and month, and the language when it isn't
yours: "Trailer · Oct 2026 · Spanish"), the Shorts as a row of tall cards, and "More videos" folded. Tapping
one plays it in the same player, which turns tall for a Short; while a Short plays, the Shorts come first.
Full screen is YouTube's own. ✕ or Escape closes it and stops the video. Nothing of YouTube's loads until the
sheet opens; nothing shows while the videos load, if there are none, or if they can't be loaded. A frame
that hasn't loaded after 10 s says "The video didn't load.", and "Watch on YouTube ↗" is always under it.

Signed in, "My services" in the account menu (`/services`) lists the services of the chosen country, the most
watched first, each a button that adds it to yours or takes it away; the first 24 show, then "Show all". Where
to watch then starts with the first of yours that has the title, then "Also yours", then "Elsewhere".

The Library (`/library`) shows your list as a shelf per status: In progress, Planned and Completed scroll
sideways as covers (a book shows its page, a completed title a ✓, a rated one its stars: "★ 4,5"), then
Paused, Dropped and Repeating share one list, each saying its status and rating ("Paused · ★ 3"). A series shows its next episode ("Next: S1 · E4") and how much is watched. A bar of statuses with
their counts jumps to them; each shelf holds 20 titles ("20+" when there are more), the most recently active
first (Planned: the most recently added), and "See all" opens that status alone (`/library?status=completed`)
in the same order, as a grid, with "Load more".

Under the synopsis, a film or series shows the books it is based on ("Based on"), and a book the films and
series based on it ("Adaptations"), from Wikidata: a row of small covers with name, year and type, each
opening its page. Nothing shows while they load, when there are none, or if they can't be loaded, as they are
extra. Anime and manga have none. With the seed, open Dune (2021) to see its book.

A book in a series shows it under the synopsis, before the adaptations: "The Dune series" ("La saga Dune"), a
row of small covers with each book's name and place ("Book 2"), each opening its page, in order. The book
you are on is ringed and says "This book", and isn't a link; on small screens the row scrolls sideways to
it. A long series shows the 30 around it, saying which ("21–50 of 84"). The header's "Book 2 of the Dune
series" then links down to it. Nothing shows while it loads, if it can't be loaded, or for a series of one.
With the seed, open Dune Messiah.

## Feed

Signed in, the Feed (`/feed`) lists new episodes of the series on your list, except those you dropped.
"Out now" has one row per season with aired episodes you haven't watched: "S2 · E4–6", or "S2 · E1–8 ·
5 to watch" when some in between are watched, on the day of its latest episode. It stays while the season
airs and for 14 days after its last episode, and goes once you have watched them; the most recent first.
"Coming up" has one row per season and day in the next 60 days, the soonest first. "Season 3 premiere" or
"Series premiere" comes first on a row with a recent E1; a season with a date but no episodes yet is only
"Season 4 premiere". The day is "Today", "Yesterday", "Tomorrow", a weekday within the week, else "15 Jan".
Specials (season 0) never show. A row opens the series' page. Signed out, the Feed asks you to sign in,
without asking the API.

An Out now row of episodes has a ✓ button: it marks the episodes left to watch in it, by number, and the row goes.
"Severance S2 · E1–3 marked as watched" then shows above the lists with Undo, which takes the focus and
stays until the next mark; Undo unmarks only those episodes, so any watched before stay watched. Films
you plan to watch show on their release date: "Released" under Out now, "In cinemas" under Coming up,
with no ✓ (a film is marked on its page). The Feed asks for the country chosen in this browser (the one a
title's page uses) and shows, under the day, the logo of one service that streams the item there: the
first of yours, else the first known. Logos are images only, not links, and "Availability from
JustWatch" is credited under the lists when one shows.

Home shows the first four rows, the new ones first, with "See all" opening the Feed; a ✓ or Undo there
loads Continue again, which keeps its cards until the new ones come; signed out, Home has no
Feed section. The days are UTC, as the API's are. To see a feed on a fresh database, track "Lighthouse Hours"
(a made-up series the backend's `npm run seed:dev` dates from the day it runs) or any series airing now.

## Lists

Signed in, you can make lists of anything: films, series, books, anime and manga together. Home shows your
lists, newest change first, with "See all" opening `/lists`, where New list makes one. A list has a name (80
characters at most), a description (1000), a cover (one of its titles, or its first four), and can be
ranked: numbers, with #1 large. You can have 200 lists, of 500 titles each.

- **A list's page** (`/lists/:listId`) shows its titles in order, each with your status and stars and the
  note you wrote (500 characters), "Shown with the list.". "+ Add" searches and adds at the end, several
  in a row; "Reorder" gives each title Move up, Move down and "Move … to #…", saved one move at a time (a
  failed move goes back and says so). The "⋯" of a title writes its note or removes it, with Undo. On wide
  screens your other lists are beside it. Another user's list is "Page not found", as one that doesn't
  exist.
- **From a title's page**, Add to list picks a list (one that has it already says its place), or makes a
  new one, and for a ranked list asks where: 1 to 5, any number, or at the end (the default); with a note
  if you like.
- **Sharing:** a list is "Only you" or "Anyone with the link", in Edit list. With the link on, Share on the
  list's page opens the device's share sheet, or copies the link ("Copy link") where there is none. The
  link, `/l/<token>`, opens for anyone, signed in or not: read-only, with the owner's first name, no
  statuses or ratings, kept out of search engines (`noindex`), and for someone signed out a line about
  Trackr. Turning the link off and on again makes a new one: the old link says "This list isn't shared, or
  the link changed."

The backend's `npm run seed:dev` gives Ana "Best of 2025" (ranked, shared at
`/l/seedAnaBestOf2025Link1`) and Ben "To try this winter". Nobody can sign in as them: open Ana's link to
see a shared list. With 500 titles, a list's page shows them in about half a second, and Reorder turns on in
about 0.3 s: past 100 titles, each "Move … to" has every place only once pressed or reached.

## Mobile app

The Android app is this website inside [Capacitor](https://capacitorjs.com): the same build, served by the
app at `https://localhost`, with the native project in `android/`. The plan it was built from is
`.context/mobile-app.md`.

### Setup

Install [Android Studio](https://developer.android.com/studio) and let it download the Android SDK. Then
tell the tools where the SDK and Android Studio's Java are, for example in `~/.bashrc`:

```bash
export ANDROID_HOME="$HOME/Android/Sdk"
export JAVA_HOME="$HOME/android-studio/jbr"
export PATH="$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$JAVA_HOME/bin"
```

`npx cap doctor` says whether Capacitor finds them. For the emulator, make a device in Android Studio's Device
Manager with a **Google Play** image, which has the Google sign-in the app needs, and add a Google account
in its Settings.

### Running it

The app asks the API at the address in `.env.android` (git-ignored); without one, it has no API. Against the
API on this computer:

```bash
VITE_API_BASE_URL=http://localhost:3000
```

The emulator or phone reaches it through adb, again after each restart of the emulator or each time the
phone is plugged in:

```bash
adb reverse tcp:3000 tcp:3000
```

Then, with the API running:

```bash
npm run app:android
```

It typechecks, builds the website with `.env.android` (`vite build --mode android`), copies it into
`android/` (`cap sync android`), and installs and opens the app on a device you pick (`cap run android`).
A phone shows up once Developer options and USB debugging are on, and you allow this computer on it
(`adb devices` lists it). Against a deployed API, put its address in `.env.android` instead
(`https://api.example.com`) and skip `adb reverse`.

### Sign-in in the app

The app signs in with Android's own Google sign-in, not Google's web button. It needs two clients in the
same Google Cloud project:

- **The web client** stays in `.env.local` as `VITE_GOOGLE_CLIENT_ID`. The app passes it to Google, and
  its ID tokens are for it. Don't put the Android client id there: sign-in then fails on the website and in
  the app.
- **An Android client** with package name `app.trackr.dev` and the SHA-1 of the key that signs the app. Its
  id goes nowhere, but Google refuses the sign-in without it. For the debug key on this computer:

  ```bash
  keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android | grep SHA1
  ```

  Each computer has its own debug key, so each needs its SHA-1 added. A release build needs its key's SHA-1
  too.

The API's `GOOGLE_CLIENT_IDS` must list the web client; listing the Android one as well does no harm.

The app has no cookie: the API answers its sign-in (`client: "app"`) with a session token, which the app
keeps in the phone's storage (`@capacitor/preferences`) and sends as `Authorization: Bearer`. It lasts as
the website's session does, and signing out ends it on the API too. The API allows the app's origins
(`https://localhost`, `capacitor://localhost`) in CORS, without cookies.

### What only the app does

`src/app/native.ts` sets up what only the app needs, and does nothing on the website:

- **Back** closes the sheet or menu on top, then goes back a page, and closes the app on the first page.
- **The status bar** has light icons on the dark theme and dark icons on the light one.
- **The tab bar** hides while a text field has focus, as the keyboard would otherwise push it up onto
  itself. The CSS knows the app by `data-app` on `<html>`.

Links to other sites ("Watch on Netflix") open in the phone's browser or app, which Capacitor does by
itself. The app id `app.trackr.dev` is a placeholder until the app is published.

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
