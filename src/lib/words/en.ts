/**
 * The website's own words in English: the source of every other language's (`Words`). One object
 * per area; a word with values is a function. See `.context/website-language.md`.
 */
export const en = {
  /** The language these words are in, for `<html lang>`. */
  language: 'en',
  shell: {
    skip: 'Skip to content',
    back: 'Back',
    toLight: 'Switch to light theme',
    toDark: 'Switch to dark theme',
    mainNav: 'Main',
    home: 'Home',
    feed: 'Feed',
    library: 'Library',
    discover: 'Discover',
    /** TMDB requires this notice wherever its data is used. */
    tmdbNotice: 'This product uses the TMDB API but is not endorsed or certified by TMDB.',
  },
  // Numbers come already formatted for the language (lib/format.ts).
  format: {
    hours: (hours: string) => `${hours}h`,
    minutes: (minutes: string) => `${minutes}m`,
    andMore: (names: string, more: string) => `${names} and ${more} more`,
    pages: { one: (pages: string) => `${pages} page`, other: (pages: string) => `${pages} pages` },
    reading: 'Reading',
    page: (page: string) => `Page ${page}`,
    pageOf: (page: string, total: string) => `Page ${page} of ${total}`,
    pageOfAbout: (page: string, count: string) => `Page ${page} of about ${count}`,
    /** Not "the The Expanse series", nor "the Discworld series series". */
    series: (name: string, position: string | null) => {
      const series = `${/^the\s/i.test(name) ? '' : 'the '}${name}${/\bseries$/i.test(name) ? '' : ' series'}`;
      return position === null ? `Part of ${series}` : `Book ${position} of ${series}`;
    },
    // Days near today (lib/format.ts formatDay).
    today: 'Today',
    yesterday: 'Yesterday',
    tomorrow: 'Tomorrow',
  },
  /** How each media type is called on screen. Kept in the order in which they are shown. */
  mediaTypes: {
    movie: { one: 'Film', many: 'Films' },
    tv: { one: 'Series', many: 'Series' },
    book: { one: 'Book', many: 'Books' },
    anime: { one: 'Anime', many: 'Anime' },
    manga: { one: 'Manga', many: 'Manga' },
  },
  search: {
    title: 'Search',
    tab: (query: string) => `${query} · Search · Trackr`,
    label: 'Search titles',
    placeholder: 'Search titles…',
    clear: 'Clear search',
    submit: 'Search',
    type: 'Type',
    all: 'All',
    recent: 'Recent',
    clearRecent: 'Clear',
    clearRecentLabel: 'Clear recent searches',
    typeMore: (count: string) => `Type at least ${count} characters to search.`,
    tooMany: 'Too many searches.',
    failed: 'Something went wrong with the search.',
    noMatches: (query: string) =>
      `No matches for “${query}”. Check the spelling, or try a shorter name or another type.`,
    searching: 'Searching…',
    noTitles: 'No titles found',
    titles: {
      one: (count: string) => `${count} title`,
      other: (count: string) => `${count} titles`,
    },
  },
  /** A title's page (W5): numbers come already formatted. */
  title: {
    originalName: 'Original name: ',
    ongoing: 'Ongoing',
    present: (year: string) => `${year} – present`,
    upcoming: 'Upcoming',
    cancelled: 'Cancelled',
    rated: {
      one: (value: string, votes: string) => `Rated ${value} out of 10 by ${votes} person`,
      other: (value: string, votes: string) => `Rated ${value} out of 10 by ${votes} people`,
    },
    genres: 'Genres',
    seasons: 'Seasons',
    /** The books a film or series is based on (adaptations.md AD-D11). */
    basedOn: 'Based on',
    /** The films and series based on a book. */
    adaptations: 'Adaptations',
    /** A book's series (book-series.md BS-D9): as `format.series`, not "The The Expanse series". */
    seriesHeading: (name: string) =>
      `${/^the\s/i.test(name) ? '' : 'The '}${name}${/\bseries$/i.test(name) ? '' : ' series'}`,
    bookInSeries: (position: string) => `Book ${position}`,
    /** Read after the book you are on, which isn't a link. */
    thisBook: 'This book',
    /** Which of a long series' books are shown: numbers come already formatted. */
    seriesRange: (first: string, last: string, total: string) => `${first}–${last} of ${total}`,
    season: (season: string) => `Season ${season}`,
    specials: 'Specials',
    /** A season's tab: short. Its accessible name adds the full name after it. */
    seasonTab: (season: string) => `S${season}`,
    signInToTrack: 'Sign in to tick off episodes as you watch.',
    progressNotLoaded: 'Your progress couldn’t load.',
    notSaved: 'Your progress couldn’t be saved.',
    /** Before the date of an episode not out yet, for screen readers. */
    notOutYet: 'Not out yet:',
    dateTba: 'Date TBA',
    episodes: {
      one: (episodes: string) => `${episodes} episode`,
      other: (episodes: string) => `${episodes} episodes`,
    },
    watched: {
      one: (episodes: string) => `${episodes} watched`,
      other: (episodes: string) => `${episodes} watched`,
    },
    /** Of the season's aired episodes. */
    seasonWatched: (watched: string, aired: string) => `${watched} of ${aired} watched`,
    markAll: {
      one: () => 'Mark as watched',
      other: (aired: string) => `Mark all ${aired}`,
    },
    unmarkAll: 'Unmark all',
    upNext: 'Up next',
    episodeCode: (episode: string, name: string) => `E${episode} · ${name}`,
    /** Up next's button; the episode is its description. */
    watchedButton: 'Watched',
    showAllEpisodes: (episodes: string) => `Show all ${episodes} episodes`,
    episodesNotYet: 'The episodes of this season are not available yet.',
    noEpisodes: 'This season has no episodes yet.',
    episodeWatched: (season: string, episode: string) => `Watched: ${season}, episode ${episode}`,
    episode: (episode: string) => `Episode ${episode}`,
    saving: 'Saving…',
    page: 'Page',
    ofPages: (total: string) => `of ${total}`,
    ofAboutPages: (count: string) => `of about ${count}`,
    save: 'Save',
    otherEdition: 'Different edition?',
    editionPages: 'Pages in your edition',
  },
  /** Your entry on a title's page: the list's bar (W5b). */
  entry: {
    /** In the order they are shown. */
    statuses: {
      in_progress: 'In progress',
      planned: 'Planned',
      completed: 'Completed',
      paused: 'Paused',
      dropped: 'Dropped',
      repeating: 'Repeating',
    },
    markWatched: 'Mark as watched',
    wantToWatch: 'Want to watch',
    startWatching: 'Start watching',
    startReading: 'Start reading',
    wantToRead: 'Want to read',
    inLibrary: 'In your library',
    status: 'Status',
    remove: 'Remove from library',
    updatePage: 'Update your page',
    episodesWatched: (watched: string, aired: string) => `${watched} of ${aired} episodes watched`,
    noPageYet: 'No page yet',
    pageShort: (page: string) => `p. ${page}`,
    markEpisode: (season: string, episode: string) => `Mark S${season} E${episode} watched`,
    /** On the ✓ button, as Continue says it: "S4 · E1". */
    nextEpisode: (season: string, episode: string) => `S${season} · E${episode}`,
    start: 'Start',
    resume: 'Resume',
    removed: 'Removed from your library',
    restoring: 'Restoring…',
    undo: 'Undo',
    notInLibrary: 'Not in your library yet',
    alreadyFinished: 'Already finished? Mark as finished',
    /** A series still airing, in place of "Already finished?" (complete-series.md CS8). */
    completeOnceEnded: 'You can complete it once it has ended.',
    /** The status menu's Completed, disabled while a series is still airing. */
    completedOnceEnded: 'Completed (once it has ended)',
    /** The API refused to complete it: it is still airing (an old page). */
    stillAiring: 'It’s still airing: you can complete it once it has ended.',
    tooMany: 'Too many requests.',
    loadFailed: 'Where it is on your list couldn’t be loaded.',
    changeFailed: 'Your list couldn’t be changed. Try again.',
    undoFailed: 'It couldn’t be put back. Try again.',
    ratingNotBack: 'Its rating couldn’t be put back.',
    detailsNotBack: 'Its status, dates and notes couldn’t be put back.',
    pageTooFar: 'That page is past the end of your edition.',
    pageFailed: 'Your page couldn’t be saved. Try again.',
    progressFailed: 'Your progress couldn’t be saved. Try again.',
  },
  rating: {
    howWasIt: 'How was it?',
    yours: 'Your rating',
    closeParts: 'Close the parts',
    editParts: 'Edit the parts',
    rateParts: 'Rate the parts',
    notRated: 'not rated',
    clear: 'Clear',
    clearLabel: 'Clear your rating',
    overallFirst: 'Rate it overall first.',
    partNotRated: 'Not rated',
    /** After the number: "4,5 stars". */
    star: { one: 'star', other: 'stars' },
    /** `part` in lower case, or empty for the overall rating. */
    rate: {
      one: (stars: string, part: string) => `Rate ${part ? `${part} ` : ''}${stars} star`,
      other: (stars: string, part: string) => `Rate ${part ? `${part} ` : ''}${stars} stars`,
    },
    parts: {
      story: 'Story',
      acting: 'Acting',
      visuals: 'Visuals',
      music: 'Music',
      characters: 'Characters',
      pacing: 'Pacing',
      ending: 'Ending',
      writing: 'Writing',
      art: 'Art',
    },
    failed: 'Your rating couldn’t be saved.',
  },
  watch: {
    title: 'Where to watch',
    loading: (country: string) => `Loading ${country}…`,
    credit: 'Availability from',
    newTab: '(opens in a new tab)',
    watchOn: (service: string) => `Watch on ${service}`,
    notStreaming: 'Not streaming right now.',
    rentOrBuy: 'Rent or buy',
    moreWays: 'more ways to watch',
    alsoYours: 'Also yours',
    elsewhere: 'Elsewhere',
    alsoOn: 'Also on',
    country: 'Country',
    tooMany: 'Too many requests.',
    failed: 'Where to watch it couldn’t be loaded.',
  },
  trailers: {
    /** The player's frame, for screen readers: "Trailer: Official Trailer". */
    playerTitle: (name: string) => `Trailer: ${name}`,
    didNotLoad: 'The video didn’t load.',
    watchOnYouTube: 'Watch on YouTube',
    /**
     * The button under the facts and the sheet's groups: "Trailer", else "Shorts" when there are only
     * vertical videos, else "Videos".
     */
    trailer: 'Trailer',
    shorts: 'Shorts',
    videos: 'Videos',
    count: {
      one: (count: string) => `${count} video`,
      other: (count: string) => `${count} videos`,
    },
    close: 'Close',
    trailers: 'Trailers',
    moreVideos: 'More videos',
    /** On the row of the video that is playing. */
    playing: 'Playing',
    kinds: {
      trailer: 'Trailer',
      teaser: 'Teaser',
      clip: 'Clip',
      featurette: 'Featurette',
      behindTheScenes: 'Behind the scenes',
      bloopers: 'Bloopers',
      openingCredits: 'Opening credits',
    },
  },
  titlePage: {
    loading: 'Loading…',
    synopsis: 'Synopsis',
    /** Before the synopsis's source, a link: "From Wikipedia". */
    synopsisFrom: 'From',
    notAvailable: 'Title not available',
    tooMany: 'Too many requests.',
    failed: 'Something went wrong while loading this title.',
    notFound: 'Title not found',
    notFoundLead: 'Trackr has no title at this address.',
  },
  /** The Library: a shelf per status, or one status as a grid (W6b). */
  library: {
    statuses: 'Statuses',
    titles: { one: 'title', other: 'titles' },
    seeAll: 'See all',
    /** "Paused and dropped". */
    and: 'and',
    next: (season: string, episode: string) => `Next: S${season} · E${episode}`,
    episodesOf: (watched: string, aired: string) => `${watched} / ${aired} episodes`,
    back: '‹ Library',
    tab: (status: string) => `${status} · Library · Trackr`,
    signedOut:
      'Sign in to see your list: what you plan, are watching or reading, and have finished.',
    nothingYet: 'Nothing here yet. The titles you track will show up here.',
    tooMany: 'Too many requests.',
    loadFailed: 'Your list couldn’t be loaded.',
    empty: 'Your list is empty. Find a title to add it.',
    showAll: 'Show all',
    /** `status` in lower case. */
    nothingNow: (status: string) => `Nothing ${status} right now.`,
    moreFailed: 'The rest of your list couldn’t be loaded.',
    loading: 'Loading…',
    loadMore: 'Load more',
  },
  services: {
    lead: 'Choose the services you have: where to watch a title then starts with yours.',
    signedOut: 'Sign in to choose your streaming services, so where to watch starts with them.',
    inCountry: (country: string) => `Services in ${country}`,
    tooMany: 'Too many requests.',
    loadFailed: 'The services couldn’t be loaded.',
    changeFailed: 'Your services couldn’t be changed. Try again.',
    none: 'No services are known in this country.',
    showAll: (more: string) => `Show all (${more} more)`,
  },
  pages: {
    crashed: 'Something went wrong',
    crashedLead: 'This page could not be shown.',
    reload: 'Reload',
    notFound: 'Page not found',
    notFoundLead: 'There is nothing at this address.',
    goHome: 'Go to Home',
  },
  errors: {
    wait: 'Wait a moment and try again.',
    unreachable: 'Trackr can’t be reached. Check your connection and try again.',
    retry: 'Try again',
  },
  continue: {
    title: 'Continue',
    signedOut: 'Sign in to see the series you are watching, and what comes next.',
    nothingYet: 'Nothing to continue yet. What you are reading and watching will show up here.',
    nothing:
      'Nothing to continue. Series you are watching show up here when they have an episode next.',
    seeAll: 'See all',
    seeAllLabel: 'See all you are reading and watching',
    episode: (season: string, episode: string) => `S${season} · E${episode}`,
    watched: (name: string, watched: string, aired: string) =>
      `${name}: ${watched} of ${aired} episodes watched`,
    read: (name: string, page: string, total: string) => `${name}: page ${page} of ${total}`,
    tooMany: 'Too many requests.',
    failed: 'What you are watching couldn’t be loaded.',
  },
  feed: {
    title: 'Feed',
    aired: 'Out now',
    upcoming: 'Coming up',
    signedOut: 'Sign in to see new episodes of the series you track, and films coming out.',
    nothing:
      'Nothing new. New episodes of the series on your list, and films you plan to watch, show up here.',
    tooMany: 'Too many requests.',
    failed: 'The feed couldn’t be loaded.',
    seeAll: 'See all',
    seeAllLabel: 'See all that is out and coming',
    /** `episodes`: "4", or a range, "1–8". */
    episodes: (season: string, episodes: string) => `S${season} · E${episodes}`,
    seasonPremiere: (season: string) => `Season ${season} premiere`,
    seriesPremiere: 'Series premiere',
    /** When some episodes in the range are already watched. */
    toWatch: {
      one: (count: string) => `${count} to watch`,
      other: (count: string) => `${count} to watch`,
    },
    /** A film you plan to watch, on its release date. */
    released: 'Released',
    inCinemas: 'In cinemas',
    /** The ✓ button's name: `what` is the row, "Severance S2 · E1–3". */
    markWatched: (what: string) => `Mark ${what} as watched`,
    marked: (what: string) => `${what} marked as watched`,
    markFailed: 'It couldn’t be marked as watched. Try again.',
    undoFailed: 'It couldn’t be put back. Try again.',
    undo: 'Undo',
    /** The service's logo is the image; this is said for it. */
    watchOn: (service: string) => `On ${service}`,
    credit: 'Availability from',
    newTab: '(opens in a new tab)',
  },
  discover: {
    /** `country` is its name, "Spain". */
    onServices: (country: string) => `Recent on your services in ${country}`,
    trending: 'Trending films and series',
    books: 'Trending books',
    noServices: 'Choose your streaming services to see what’s recent on them.',
    chooseServices: 'Choose your services',
    nothingOnServices: 'Nothing recent on your services that isn’t on your list already.',
    unavailable: 'This row couldn’t be loaded right now.',
    tooMany: 'Too many requests.',
    failed: 'Discover couldn’t be loaded.',
    credit: 'Availability from',
    newTab: '(opens in a new tab)',
  },
  account: {
    signIn: 'Sign in',
    lead: 'Sign in to see what you are watching and your list.',
    signingIn: 'Signing in…',
    accountOf: (name: string) => `Account of ${name}`,
    yourAccount: 'Your account',
    myServices: 'My services',
    signOut: 'Sign out',
    signingOut: 'Signing out…',
    // It changes both the website's words and the titles' (website-language.md W7).
    languages: 'Language',
    changingLanguage: 'Changing the language…',
    languageTooMany: 'Too many changes at once.',
    languageFailed: 'The language couldn’t be changed. Try again.',
    /** Why signing in or out failed: SignInStatus's `reason`. */
    failed: {
      googleUnavailable:
        "Google sign-in isn't available. Check your connection, or whether something blocks accounts.google.com.",
      refused: "Trackr didn't accept this Google account. Try another one.",
      unreachable: "Couldn't reach Trackr. Try again.",
      signOut: "Couldn't sign out. Try again.",
    },
  },
};

/** The shape every language's words must have: all of English's, and nothing else. */
export type Words = typeof en;
