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
    season: (season: string) => `Season ${season}`,
    specials: 'Specials',
    episodes: {
      one: (episodes: string) => `${episodes} episode`,
      other: (episodes: string) => `${episodes} episodes`,
    },
    watched: {
      one: (episodes: string) => `${episodes} watched`,
      other: (episodes: string) => `${episodes} watched`,
    },
    markSeason: (season: string) => `Mark ${season} as watched`,
    unmarkSeason: (season: string) => `Unmark ${season}`,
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
    feedEmpty: 'Nothing here yet. What your friends read and watch will show up here.',
    discoverEmpty: 'Nothing here yet. Trending titles and people to follow will show up here.',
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
    preview: 'Preview',
    note: 'An example of what your friends’ activity will look like.',
    example: 'Example activity',
    // The preview's invented activity (feed.mock.ts).
    reading: 'is reading',
    startedWatching: 'started watching',
    finished: 'finished',
    watching: 'is watching',
    hoursAgo: (hours: string) => `${hours}h`,
    yesterday: 'yesterday',
    daysAgo: (days: string) => `${days}d`,
    book: 'Book',
    episode: (season: string, episode: string) => `S${season} E${episode}`,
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
