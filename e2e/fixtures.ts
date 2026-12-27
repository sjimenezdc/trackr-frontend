import { randomUUID } from 'node:crypto';
import { test as base, type BrowserContext, type Page, type Request } from '@playwright/test';
import type {
  Adaptations,
  ContinueItem,
  FeedItem,
  FeedList,
  LibraryItem,
  RatingInput,
  SearchItem,
  SeriesBooks,
  Title,
  TitleDetail,
  TitleVideos,
  Video,
  WatchOptions,
  WatchProvider,
} from '../src/api/types';

import {
  answerImports,
  fakeImports,
  storedImport,
  type FakeImportRow,
  type FakeImports,
} from './fakeImports';
import { answerLists, answerSharedList, fakeLists, storedList, type FakeLists } from './fakeLists';

const COVER = 'https://image.tmdb.org/t/p/w500/cover.jpg';
/** Books' covers come from Open Library, as the API's. */
const BOOK_COVER = 'https://covers.openlibrary.org/b/id/1-L.jpg';

/** Title `index`, as the given media type: each has its own fields. */
function aTitleOf(index: number, mediaType: Title['mediaType']): Title {
  const common = {
    id: `00000000-0000-4000-8000-0000000000${10 + index}`,
    name: `Title ${index}`,
    originalName: null,
    year: 2000 + index,
    status: 'released' as const,
    synopsis: null,
    coverUrl: index % 2 === 0 ? COVER : null,
    genres: [],
    score: null,
    completeness: 'basic' as const,
    externalIds: {},
  };
  switch (mediaType) {
    case 'movie':
      return { ...common, mediaType, runtimeMinutes: null };
    case 'book':
      return { ...common, mediaType, pageCount: 300 + index, series: null };
    case 'anime':
      return { ...common, mediaType, format: 'series', runtimeMinutes: null };
    case 'tv':
    case 'manga':
      return { ...common, mediaType };
  }
}

const aTitle = (index: number): Title =>
  aTitleOf(index, (['movie', 'tv', 'book', 'anime', 'manga'] as const)[index % 5] ?? 'movie');

export const TITLES: Title[] = [
  ...Array.from({ length: 18 }, (_, index) => aTitle(index)),
  {
    ...aTitle(18),
    name: 'Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft',
  },
  { ...aTitle(19), name: 'A name that goes on and on, '.repeat(6), year: null },
];

/** A title with everything, and with names that are hard to fit. */
export const DETAIL: Extract<TitleDetail, { mediaType: 'tv' }> = {
  // Title 0 of the results, with a cover. A series, as both are wide.
  ...aTitleOf(0, 'tv'),
  mediaType: 'tv',
  name: 'Breaking Bad',
  status: 'finished',
  originalName: 'Donaudampfschifffahrtselektrizitätenhauptbetriebswerk',
  synopsis: 'A chemistry teacher turns to crime. '.repeat(20),
  synopsisLanguage: 'en-US',
  synopsisSource: null,
  genres: ['Drama', 'Crime', 'Science Fiction & Fantasy', 'Documentary'],
  score: { value: 8.6, votes: 340_000 },
  credits: {
    creators: [{ name: 'Vince Gilligan' }],
    cast: [
      { name: 'Bryan Cranston', character: 'Walter White' },
      {
        name: 'A Very Long Name Of Someone '.repeat(6),
        character: 'One of many voices / '.repeat(12),
      },
    ],
  },
  seasons: [
    {
      number: 1,
      name: 'Season 1',
      episodeCount: 2,
      airDate: '2008-01-20',
      episodes: [
        { number: 1, name: 'Pilot', runtimeMinutes: 58, airDate: '2008-01-20' },
        { number: 2, name: 'A long name. '.repeat(10), runtimeMinutes: 48, airDate: null },
      ],
    },
    { number: 2, name: null, episodeCount: 13, airDate: null, episodes: null },
  ],
};

/** A film, which isn't on the list: a film has no "start". */
export const FILM: Extract<TitleDetail, { mediaType: 'movie' }> = {
  ...(aTitleOf(0, 'movie') as Extract<Title, { mediaType: 'movie' }>),
  id: '00000000-0000-4000-8000-000000000098',
  name: 'Perfect Days',
  year: 2023,
  synopsis: 'A toilet cleaner in Tokyo goes about his days. '.repeat(6),
  synopsisLanguage: 'en-US',
  synopsisSource: null,
  coverUrl: COVER,
  genres: ['Drama'],
  score: { value: 7.9, votes: 1_200 },
  runtimeMinutes: 124,
  credits: {
    creators: [{ name: 'Wim Wenders' }],
    cast: [{ name: 'Kōji Yakusho', character: 'Hirayama' }],
  },
};

/** A film based on BOOK (adaptations.md AD5). */
export const ADAPTATION: Extract<TitleDetail, { mediaType: 'movie' }> = {
  ...(aTitleOf(5, 'movie') as Extract<Title, { mediaType: 'movie' }>),
  id: '00000000-0000-4000-8000-000000000097',
  name: 'Anna Karenina',
  year: 2012,
  synopsis: 'Tolstoy’s novel, staged as a play in a theatre. '.repeat(4),
  synopsisLanguage: 'en-US',
  synopsisSource: null,
  coverUrl: COVER,
  credits: null,
};

/** The id of a book merged into BOOK: the API answers it with BOOK, whose id differs. */
export const MERGED_ID = '00000000-0000-4000-8000-00000000e4ad';

/** What a country offers, as `getTitleWatchOptions` answers it, less the country and the date. */
type CountryOffers = Omit<WatchOptions, 'country' | 'fetchedAt' | 'countries'>;

const LOGOS = 'https://image.tmdb.org/t/p/w92';
const service = (
  id: number,
  name: string,
  logo: string | null = `/${id}.png`,
  url: string | null = null,
) => ({
  id,
  name,
  logoUrl: logo === null ? null : `${LOGOS}${logo}`,
  url,
});
/** Breaking Bad's page on Netflix, as Wikidata has it. */
export const NETFLIX_PAGE = 'https://www.netflix.com/title/70143836';
const offers = (link: string, changes: Partial<CountryOffers>): CountryOffers => ({
  link,
  subscription: [],
  free: [],
  ads: [],
  rent: [],
  buy: [],
  ...changes,
});

/** Where DETAIL and FILM stream, by title and country, as TMDB had it on 2026-12-09. */
export const WATCH: Record<string, Record<string, CountryOffers>> = {
  [DETAIL.id]: {
    US: offers('https://www.themoviedb.org/tv/1396-breaking-bad/watch?locale=US', {
      subscription: [service(8, 'Netflix', '/8.png', NETFLIX_PAGE)],
      buy: [service(10, 'Amazon Video'), service(2, 'Apple TV Store', null)],
    }),
  },
  [FILM.id]: {
    US: offers('https://www.themoviedb.org/movie/976893-perfect-days/watch?locale=US', {
      free: [service(191, 'Kanopy')],
      rent: [service(10, 'Amazon Video'), service(2, 'Apple TV Store', null)],
      buy: [service(10, 'Amazon Video')],
    }),
    ES: offers('https://www.themoviedb.org/movie/976893-perfect-days/watch?locale=ES', {
      subscription: [
        service(119, 'Amazon Prime Video'),
        service(149, 'Movistar Plus+ Ficción Total'),
        service(1899, 'HBO Max'),
      ],
    }),
  },
};

/** A video as GET /v1/titles/{id}/videos answers it. Keys are made up: YouTube is faked. */
const aVideo = (key: string, fields: Partial<Video> = {}): Video => ({
  key,
  name: key,
  type: 'trailer',
  language: 'en',
  official: true,
  publishedAt: '2013-07-16T16:00:00.000Z',
  shape: 'wide',
  ...fields,
});

/** What GET /v1/titles/{id}/videos answers, by title, in the API's order. None for the others. */
export const VIDEOS: Record<string, Video[]> = {
  [DETAIL.id]: [
    aVideo('trailerBB01', { name: 'Final Season Trailer' }),
    aVideo('teaserBB001', {
      name: 'Remember My Name',
      type: 'teaser',
      publishedAt: '2013-06-28T16:00:00.000Z',
    }),
    aVideo('featureBB01', { name: 'Inside the Final Season', type: 'featurette' }),
    aVideo('bloopersBB1', {
      name: 'Gag Reel',
      type: 'bloopers',
      publishedAt: '2013-11-26T16:00:00.000Z',
    }),
    aVideo('shortBB0001', { name: 'Say my name.', type: 'clip', shape: 'vertical' }),
    aVideo('shortBB0002', { name: 'Tread lightly.', type: 'teaser', shape: 'vertical' }),
  ],
};

/** What GET /v1/watch-providers answers, by country, as the API orders them. */
const provider = (id: number, name: string): WatchProvider => ({
  id,
  name,
  logoUrl: `${LOGOS}/${id}.png`,
});
export const PROVIDERS: Record<string, WatchProvider[]> = {
  ES: [
    provider(8, 'Netflix'),
    provider(119, 'Amazon Prime Video'),
    provider(350, 'Apple TV'),
    provider(337, 'Disney Plus'),
    provider(149, 'Movistar Plus+ Ficción Total'),
    provider(1899, 'HBO Max'),
    provider(63, 'Filmin'),
  ],
  // More than the page shows before "Show all".
  US: [
    provider(8, 'Netflix'),
    provider(9, 'Amazon Prime Video'),
    provider(350, 'Apple TV'),
    provider(337, 'Disney Plus'),
    provider(15, 'Hulu'),
    provider(191, 'Kanopy'),
    ...Array.from({ length: 24 }, (_, i) => provider(5000 + i, `Channel ${i + 1}`)),
  ],
};

/** A book, to read: its page and the pages of the reader's edition go through progress. */
export const BOOK: Extract<TitleDetail, { mediaType: 'book' }> = {
  ...(aTitleOf(4, 'book') as Extract<Title, { mediaType: 'book' }>),
  id: '00000000-0000-4000-8000-000000000099',
  name: 'Anna Karenina',
  originalName: 'Анна Каренина',
  year: 1876,
  synopsis: 'A married woman falls for a young officer. '.repeat(8),
  synopsisLanguage: 'en-US',
  synopsisSource: null,
  coverUrl: BOOK_COVER,
  pageCount: 660,
  credits: { creators: [{ name: 'Leo Tolstoy' }], cast: [] },
  otherNames: ['Ana Karenina'],
  originalLanguage: 'ru',
  editionCount: 1317,
  readers: { wantToRead: 1298, reading: 93, read: 116 },
  characters: ['Anna Karenina'],
  places: ['Russia'],
  wikipedia: 'https://en.wikipedia.org/wiki/Anna_Karenina',
  authors: [{ name: 'Leo Tolstoy', birthYear: 1828, deathYear: 1910 }],
};

/** A title as lists give it: its own page's fields left out. */
function listed(detail: TitleDetail): Title {
  const { id, mediaType, name, originalName, year, status, synopsis, coverUrl, genres } = detail;
  const { score, completeness, externalIds } = detail;
  const extra = mediaType === 'book' ? { pageCount: detail.pageCount, series: detail.series } : {};
  return {
    ...aTitleOf(0, mediaType),
    ...{ id, name, originalName, year, status, synopsis, coverUrl, genres, score },
    ...{ completeness, externalIds, ...extra },
  } as Title;
}

/**
 * What GET /v1/titles/{id}/adaptations answers, by title: BOOK's films and series, newest first,
 * one undated with a long name; the film's book. Nothing for any other.
 */
export const ADAPTATIONS: Record<string, Adaptations> = {
  [BOOK.id]: {
    basedOn: [],
    adaptations: [
      listed(ADAPTATION),
      { ...aTitleOf(7, 'tv'), name: 'A name that goes on and on, '.repeat(4), year: null },
      { ...aTitleOf(6, 'movie'), name: 'Anna Karenina', year: 1948 },
    ],
  },
  [ADAPTATION.id]: { basedOn: [listed(BOOK)], adaptations: [] },
};

/** BOOK as the first of a series, and the second, whose page opens from it (book-series.md BS5). */
export const SERIES_FIRST: Extract<TitleDetail, { mediaType: 'book' }> = {
  ...BOOK,
  name: 'Dune',
  originalName: 'Dune',
  year: 1965,
  pageCount: 605,
  series: { name: 'Dune', position: '1' },
  credits: { creators: [{ name: 'Frank Herbert' }], cast: [] },
};
export const SERIES_SECOND: Extract<TitleDetail, { mediaType: 'book' }> = {
  ...SERIES_FIRST,
  id: '00000000-0000-4000-8000-000000000096',
  name: 'Dune Messiah',
  originalName: 'Dune Messiah',
  year: 1969,
  pageCount: 256,
  series: { name: 'Dune', position: '2' },
};
const inSeries = (title: Title, position: string) => ({ position, title });
const seriesBook = (index: number, name: string): Title => ({
  ...aTitleOf(index, 'book'),
  id: `00000000-0000-4000-8000-0000000003${String(index).padStart(2, '0')}`,
  name,
});
/** The Dune series as GET /v1/titles/{id}/series answers it: one long name, one at 2.5. */
const DUNE_BOOKS = [
  inSeries(listed(SERIES_FIRST), '1'),
  inSeries(listed(SERIES_SECOND), '2'),
  inSeries(seriesBook(1, 'A tale told between the second and the third, at some length'), '2.5'),
  inSeries(seriesBook(2, 'Children of Dune'), '3'),
  inSeries(seriesBook(3, 'God Emperor of Dune'), '4'),
  inSeries(seriesBook(4, 'Heretics of Dune'), '5'),
  inSeries(seriesBook(5, 'Chapterhouse: Dune'), '6'),
];
export const SERIES: Record<string, SeriesBooks> = {
  [SERIES_FIRST.id]: { name: 'Dune', total: DUNE_BOOKS.length, books: DUNE_BOOKS },
  [SERIES_SECOND.id]: { name: 'Dune', total: DUNE_BOOKS.length, books: DUNE_BOOKS },
};
/** BOOK as book 35 of 84: the 30 around it, 21 to 50. */
export const LONG_SERIES: Record<string, SeriesBooks> = {
  [BOOK.id]: {
    name: 'Geronimo Stilton',
    total: 84,
    books: Array.from({ length: 30 }, (_, index) =>
      index + 21 === 35
        ? inSeries(listed(BOOK), '35')
        : inSeries(seriesBook(index + 21, `Geronimo Stilton ${index + 21}`), String(index + 21)),
    ),
  },
};

/** The book as Continue lists it, with a page of the reader's edition. */
export const READING: ContinueItem = {
  kind: 'pages',
  title: {
    id: BOOK.id,
    mediaType: 'book',
    name: BOOK.name,
    originalName: BOOK.originalName,
    year: BOOK.year,
    status: BOOK.status,
    synopsis: BOOK.synopsis,
    coverUrl: BOOK.coverUrl,
    genres: BOOK.genres,
    score: BOOK.score,
    completeness: BOOK.completeness,
    externalIds: BOOK.externalIds,
    pageCount: BOOK.pageCount,
    series: BOOK.series,
  },
  currentPage: 120,
  pageTotal: 864,
};

/** Series to continue, with names that are hard to fit. */
export const CONTINUE: ContinueItem[] = [
  {
    kind: 'episodes',
    title: { ...aTitleOf(0, 'tv'), name: 'Breaking Bad' },
    watchedCount: 3,
    airedCount: 62,
    next: { season: 1, episode: 4, name: 'Cancer Man', airDate: '2008-02-17' },
  },
  {
    kind: 'episodes',
    title: { ...aTitleOf(1, 'anime'), name: 'A name that goes on and on, '.repeat(4) },
    watchedCount: 120,
    airedCount: 121,
    next: {
      season: 12,
      episode: 121,
      name: 'Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbau',
      airDate: '2025-01-01',
    },
  },
  {
    kind: 'episodes',
    title: { ...aTitleOf(3, 'tv'), name: 'Severance' },
    watchedCount: 0,
    airedCount: 19,
    next: { season: 1, episode: 1, name: null, airDate: '2022-02-18' },
  },
];

/** The day `offset` days from today where the tests run, as the website counts days. */
export function dayFrom(offset: number): string {
  const day = new Date();
  day.setDate(day.getDate() + offset);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

const feedItem = (
  title: Title,
  airDate: string,
  changes: Partial<Omit<FeedItem, 'title' | 'airDate'>> = {},
): FeedItem => ({
  title,
  airDate,
  season: 2,
  firstEpisode: 6,
  lastEpisode: 6,
  episodeCount: 1,
  seasonPremiere: false,
  seriesPremiere: false,
  watchOn: null,
  ...changes,
});

/**
 * The feed, from the day the tests run, with names that are hard to fit. Breaking Bad is DETAIL.
 * An aired item is a season's episodes left to watch (feed.md N-D15): three of Breaking Bad's, on
 * Netflix. A film comes last (N-D27).
 */
export const FEED: FeedList = {
  aired: [
    feedItem({ ...aTitleOf(0, 'tv'), name: 'Breaking Bad' }, dayFrom(-1), {
      firstEpisode: 4,
      lastEpisode: 6,
      episodeCount: 3,
      watchOn: { id: 8, name: 'Netflix', logoUrl: `${LOGOS}/8.png` },
    }),
    feedItem(
      { ...aTitleOf(3, 'tv'), name: 'A name that goes on and on, '.repeat(4) },
      dayFrom(-3),
      {
        season: 12,
        firstEpisode: 1,
        lastEpisode: 121,
        episodeCount: 120,
        seasonPremiere: true,
      },
    ),
  ],
  upcoming: [
    feedItem({ ...aTitleOf(0, 'tv'), name: 'Breaking Bad' }, dayFrom(1), {
      firstEpisode: 7,
      lastEpisode: 7,
    }),
    feedItem({ ...aTitleOf(8, 'tv'), name: 'Severance' }, dayFrom(27), {
      season: 3,
      firstEpisode: null,
      lastEpisode: null,
      episodeCount: 0,
      seasonPremiere: true,
    }),
    feedItem({ ...aTitleOf(1, 'movie'), name: 'Harbour Lights' }, dayFrom(40), {
      season: null,
      firstEpisode: null,
      lastEpisode: null,
      episodeCount: 0,
    }),
  ],
};

const STATUSES = ['in_progress', 'planned', 'completed', 'paused', 'dropped', 'repeating'] as const;

/** The user's list: every title of the search, each with a status. */
/**
 * What Discover answers (discover.md D6): covers to pick from, with names that are hard to fit
 * (Title 18 and 19). The API leaves out coverless titles; a cover that fails still shows a placeholder.
 */
export const DISCOVER = {
  trending: [
    ...TITLES.filter(({ mediaType }) => mediaType === 'movie' || mediaType === 'tv'),
    ...TITLES.slice(18),
  ],
  books: TITLES.filter(({ mediaType }) => mediaType === 'book'),
  services: TITLES.filter(({ mediaType }) => mediaType === 'movie' || mediaType === 'tv').slice(
    0,
    5,
  ),
};

export const ENTRIES: LibraryItem[] = TITLES.map((title, index) => ({
  entry: {
    titleId: title.id,
    status: STATUSES[index % STATUSES.length] ?? 'planned',
    startedOn: null,
    finishedOn: null,
    notes: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    currentPage: null,
    pageTotal: null,
    rating: null,
  },
  title,
}));

/** An entry being read, for a title the screens put on the list. */
const READING_ENTRY: LibraryItem['entry'] = {
  ...ENTRIES[0]!.entry,
  status: 'in_progress',
  currentPage: 120,
  pageTotal: 640,
};

/** Who the fake Google and API sign in. Their language is the API's `language`. */
export const ANA = { id: '00000000-0000-4000-8000-0000000000a1', name: 'Ana', picture: null };

/** The catalogue's languages, as the website's build lists them (playwright.config.ts). */
export const LANGUAGES = ['en-US', 'es-ES'];

/** BOOK's name when the API is asked in Spanish. */
export const BOOK_IN_SPANISH = 'Ana Karenina';
/** The book's synopsis in Spanish: the summary of its Spanish Wikipedia article. */
export const BOOK_SYNOPSIS_IN_SPANISH = 'Ana Karénina es una novela de León Tolstói.';
export const BOOK_ARTICLE_IN_SPANISH = 'https://es.wikipedia.org/wiki/Ana_Karenina';

/** The cookie of a session, as Trackr's. */
export const SESSION_COOKIE = '__Host-trackr_session';

/** Entries per page, as the API would cut them when not asked for a limit. */
const PAGE = 8;

export interface Api {
  /** Answers every request with this status, until it is null. */
  failWith: number | null;
  /** DETAIL's status: one still airing can't be completed (complete-series.md). */
  seriesStatus: TitleDetail['status'];
  titles: Title[];
  /** How long a title takes to arrive, in ms. */
  titleDelay: number;
  /** The requests it got, as path and query. */
  requests: string[];
  /** The searches among them. */
  searches(): string[];
  /** What GET /v1/me/continue answers. */
  continue: ContinueItem[];
  /** What GET /v1/me/feed answers. */
  feed: FeedList;
  /** What GET /v1/discover and GET /v1/me/discover answer from. */
  discover: typeof DISCOVER;
  /** The list that GET /v1/me/entries answers from, in pages. */
  entries: LibraryItem[];
  /** Watched episodes of DETAIL, as '1x2'. */
  watched: Set<string>;
  /** What GET /v1/titles/{BOOK.id} answers: BOOK, unless a screen gives another book. */
  book: TitleDetail;
  /** What GET /v1/titles/{id}/adaptations answers from, by title. */
  adaptations: Record<string, Adaptations>;
  /** What GET /v1/titles/{id}/series answers from, by title: no series by default. */
  series: Record<string, SeriesBooks>;
  /** What GET /v1/titles/{id}/watch answers from, by title and country. */
  watch: Record<string, Record<string, CountryOffers>>;
  /** What GET /v1/titles/{id}/videos answers from, by title. */
  videos: Record<string, Video[]>;
  /** What GET /v1/watch-providers answers from, by country. */
  providers: Record<string, WatchProvider[]>;
  /** The user's services, as PUT /v1/me/services saved them. */
  myServices: number[];
  /** Where the user is in BOOK. */
  reading: { currentPage: number | null; pageTotal: number | null };
  /** The sessions it started and hasn't ended: what the cookie holds. */
  sessions: Set<string>;
  /** Each Authorization header it was sent. The website must send none. */
  authorizations: string[];
  /** The account's language, as PATCH /v1/me saved it. */
  language: string;
  /** Each Accept-Language header it was sent, as path and header. */
  languages: string[];
  /** The import endpoints: what an upload holds, and the imports made (`e2e/fakeImports.ts`). */
  imports: FakeImports;
  /** The user's lists (`e2e/fakeLists.ts`). */
  lists: FakeLists;
}

/** How far the user is in DETAIL, as the API sums it up from `api.watched`. */
function progressOf(api: Api) {
  // Aired episodes count, and the first aired one not watched is next.
  const aired = DETAIL.seasons.flatMap(({ number: season, episodes }) =>
    (episodes ?? [])
      .filter(({ airDate }) => airDate !== null)
      .map(({ number: episode, name, airDate }) => ({ season, episode, name, airDate })),
  );
  const seen = ({ season, episode }: { season: number; episode: number }) =>
    api.watched.has(`${season}x${episode}`);
  return {
    watchedCount: aired.filter(seen).length,
    airedCount: aired.length,
    next: aired.find((episode) => !seen(episode)) ?? null,
  };
}

async function fakeApi(page: Page): Promise<Api> {
  const api: Api = {
    failWith: null,
    seriesStatus: 'finished',
    titles: TITLES,
    titleDelay: 0,
    requests: [],
    continue: CONTINUE,
    feed: FEED,
    discover: DISCOVER,
    entries: ENTRIES,
    watched: new Set(),
    book: BOOK,
    watch: WATCH,
    videos: VIDEOS,
    adaptations: ADAPTATIONS,
    series: {},
    providers: PROVIDERS,
    myServices: [],
    reading: { currentPage: null, pageTotal: null },
    sessions: new Set(),
    authorizations: [],
    language: 'en-US',
    languages: [],
    imports: fakeImports(),
    lists: fakeLists(),
    searches: () => api.requests.filter((request) => request.startsWith('/v1/search')),
  };

  // First the widest: what no route below takes must not reach the network.
  await page
    .context()
    .route('**/*', (route) =>
      new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort(),
    );
  const picture = {
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="750"><rect width="500" height="750" fill="#335"/></svg>',
  };
  // Open Library's real covers redirect to archive.org's servers, which the page's policy allows
  // (test/headers.test.ts); WebKit's and Firefox's fakes can't redirect, so this answers at once.
  await page
    .context()
    .route(/^https:\/\/(image\.tmdb\.org|covers\.openlibrary\.org)\//, (route) =>
      route.fulfill(picture),
    );
  // YouTube's player and pictures (trailers.md D9, D11): a page and a picture of their own, so
  // that the tests never reach YouTube.
  await page.context().route('https://www.youtube-nocookie.com/embed/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!DOCTYPE html><html lang="en"><title>Fake player</title><body style="margin:0;background:#000"></body></html>',
    }),
  );
  await page.context().route('https://i.ytimg.com/vi/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="480" height="360" fill="#533"/></svg>',
    }),
  );
  await page.context().route('**/v1/**', async (route) => {
    const request = route.request();
    const { pathname, search } = new URL(request.url());
    api.requests.push(pathname + search);
    const authorization = await request.headerValue('authorization');
    if (authorization !== null) api.authorizations.push(authorization);
    // As the API (L2, L5): the account's language when signed in, else the header's.
    const header = (await request.headerValue('accept-language')) ?? '';
    api.languages.push(`${pathname} ${header}`);
    // As the API: the browser sends the cookie, which says whose session it is.
    const cookie = await sessionCookie(page, request);
    const signedIn = cookie !== undefined && api.sessions.has(cookie);
    const spanish = signedIn ? api.language === 'es-ES' : /^es\b/.test(header);
    // As the API's catalogue answers: the language they are in.
    const inLanguage = { 'content-language': spanish ? 'es-ES' : 'en-US' };
    const problem = (status: number) =>
      route.fulfill({ status, json: { type: 'about:blank', title: 'Problem', status } });

    if (api.failWith !== null) {
      await problem(api.failWith);
    } else if (pathname.startsWith('/v1/me/imports') || pathname === '/v1/import-sources') {
      // Signed in only, as the API (an import is the user's).
      if (pathname !== '/v1/import-sources' && !signedIn) return problem(401);
      const addToList = (title: Title, status: LibraryItem['entry']['status'] | undefined) => {
        const entry = { ...ENTRIES[0]!.entry, titleId: title.id, status: status ?? 'planned' };
        api.entries = [{ entry, title }, ...api.entries];
      };
      if (!(await answerImports(route, pathname, api.imports, addToList))) await problem(404);
    } else if (pathname.startsWith('/v1/shared-lists/')) {
      // For anyone, signed in or not, as the API (lists.md D4).
      await answerSharedList(route, pathname, api.lists, ANA.name);
    } else if (pathname === '/v1/sessions') {
      const { idToken } = request.postDataJSON() as { idToken: string };
      if (idToken !== fakeToken()) return problem(401);
      const session = randomUUID();
      api.sessions.add(session);
      if (isWebKit(page)) await page.context().addCookies([sessionCookieOf(session)]);
      await route.fulfill({
        status: 201,
        headers: {
          'set-cookie': `${SESSION_COOKIE}=${session}; Path=/; Max-Age=15552000; HttpOnly; Secure; SameSite=Lax`,
        },
        json: { user: { ...ANA, language: api.language } },
      });
    } else if (pathname === '/v1/sessions/current') {
      if (cookie !== undefined) api.sessions.delete(cookie);
      if (isWebKit(page)) await page.context().clearCookies({ name: SESSION_COOKIE });
      await route.fulfill({
        status: 204,
        headers: {
          'set-cookie': `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
        },
      });
    } else if (pathname.startsWith('/v1/me') && !signedIn) {
      await problem(401);
    } else if (pathname.startsWith('/v1/me/lists')) {
      const world = {
        ownerName: ANA.name,
        title: (titleId: string) =>
          [...api.titles, ...api.entries.map(({ title }) => title)].find(
            ({ id }) => id === titleId,
          ),
        entry: (titleId: string) =>
          api.entries.find(({ entry }) => entry.titleId === titleId)?.entry,
      };
      if (!(await answerLists(route, pathname, api.lists, world))) await problem(404);
    } else if (pathname === '/v1/me') {
      if (request.method() === 'PATCH') {
        const { language } = request.postDataJSON() as { language: string };
        if (!LANGUAGES.includes(language)) return problem(422);
        api.language = language;
      }
      await route.fulfill({ json: { ...ANA, language: api.language } });
    } else if (pathname === `/v1/me/progress/${BOOK.id}`) {
      if (route.request().method() === 'GET') {
        await route.fulfill({ json: { kind: 'pages', ...api.reading, pageCount: BOOK.pageCount } });
      } else {
        // As the API: the page, the total if given, the book in progress, and first in Continue.
        const body = route.request().postDataJSON() as {
          currentPage: number | null;
          pageTotal?: number | null;
        };
        const pageTotal = body.pageTotal === undefined ? api.reading.pageTotal : body.pageTotal;
        if (body.currentPage !== null && pageTotal !== null && body.currentPage > pageTotal) {
          await problem(422);
          return;
        }
        api.reading = { currentPage: body.currentPage, pageTotal };
        const found = api.entries.find(({ title }) => title.id === BOOK.id);
        if (body.currentPage !== null) {
          const kept = found && ['completed', 'repeating'].includes(found.entry.status);
          const entry = {
            ...(found?.entry ?? ENTRIES[0]!.entry),
            titleId: BOOK.id,
            status: kept ? found.entry.status : ('in_progress' as const),
            ...api.reading,
          };
          api.entries = [
            { entry, title: READING.title },
            ...api.entries.filter(({ title }) => title.id !== BOOK.id),
          ];
        }
        api.continue = [
          { ...READING, ...api.reading },
          ...api.continue.filter(({ title }) => title.id !== BOOK.id),
        ];
        await route.fulfill({ status: 204 });
      }
    } else if (pathname.startsWith('/v1/me/progress/')) {
      const method = route.request().method();
      if (method === 'GET') {
        const watched = [...api.watched].sort().map((position) => {
          const [season, episode] = position.split('x').map(Number);
          return { season: season!, episode: episode!, watchedAt: '2026-12-01T00:00:00.000Z' };
        });
        await route.fulfill({ json: { kind: 'episodes', watched, ...progressOf(api) } });
      } else {
        // As the API: named episodes, or the aired ones of a season.
        const body = route.request().postDataJSON() as {
          episodes?: { season: number; episode: number }[];
          range?: { first: { season: number } };
        };
        const positions =
          body.episodes?.map(({ season, episode }) => `${season}x${episode}`) ??
          (DETAIL.seasons.find(({ number }) => number === body.range?.first.season)?.episodes ?? [])
            .filter(({ airDate }) => airDate !== null)
            .map(({ number }) => `${body.range!.first.season}x${number}`);
        positions.forEach((position) =>
          method === 'PUT' ? api.watched.add(position) : api.watched.delete(position),
        );
        await route.fulfill({ status: 204 });
      }
    } else if (pathname.startsWith('/v1/me/ratings/')) {
      // As the API: only a finished title on the list can be rated (rating-when-finished.md), and
      // the rating replaces the last one.
      const titleId = pathname.split('/').pop();
      const found = api.entries.find(({ title }) => title.id === titleId);
      if (route.request().method() === 'PUT') {
        if (!found) {
          await route.fulfill({ status: 404, contentType: 'application/problem+json', body: '{}' });
        } else if (!['completed', 'repeating'].includes(found.entry.status)) {
          await route.fulfill({ status: 409, contentType: 'application/problem+json', body: '{}' });
        } else {
          const { value, parts = {} } = route.request().postDataJSON() as RatingInput;
          found.entry = { ...found.entry, rating: { value, parts } };
          await route.fulfill({ json: found.entry });
        }
      } else {
        if (found) found.entry = { ...found.entry, rating: null };
        await route.fulfill({ status: 204 });
      }
    } else if (pathname.startsWith('/v1/me/entries/')) {
      const titleId = pathname.split('/').pop();
      const method = route.request().method();
      const found = api.entries.find(({ title }) => title.id === titleId);
      // As below: a title not on the list is Breaking Bad, unless it is the film.
      const { mediaType } = found?.title ?? (titleId === FILM.id ? FILM : DETAIL);
      const isSeries = mediaType === 'tv' || mediaType === 'anime';
      const completing = isSeries && found?.entry.status !== 'completed';
      if (method === 'PUT') {
        const input = route.request().postDataJSON() as Pick<LibraryItem['entry'], 'status'>;
        // As the API: a series still airing can't be completed; one that ends gets every
        // episode but specials marked.
        if (input.status === 'completed' && completing) {
          if (api.seriesStatus !== 'finished' && api.seriesStatus !== 'cancelled') {
            return problem(409);
          }
          for (const { number: season, episodes } of DETAIL.seasons) {
            if (season === 0) continue;
            (episodes ?? []).forEach(({ number }) => api.watched.add(`${season}x${number}`));
          }
        }
        const entry = {
          ...(found?.entry ?? ENTRIES[0]!.entry),
          ...input,
          titleId: titleId!,
        };
        api.entries = [
          {
            entry,
            title: found?.title ?? (titleId === FILM.id ? FILM : { ...DETAIL, id: titleId! }),
          },
          ...api.entries.filter(({ title }) => title.id !== titleId),
        ];
        await route.fulfill({ json: entry });
      } else if (method === 'DELETE') {
        api.entries = api.entries.filter(({ title }) => title.id !== titleId);
        // As the API: a book's page is kept in its entry, so it goes with it.
        if (titleId === BOOK.id) {
          api.reading = { currentPage: null, pageTotal: null };
          api.continue = api.continue.filter(({ title }) => title.id !== BOOK.id);
        }
        await route.fulfill({ status: 204 });
      } else {
        await route.fulfill({ json: found ? { entry: found.entry } : {} });
      }
    } else if (pathname === '/v1/me/entries') {
      const query = new URL(route.request().url()).searchParams;
      const status = query.get('status');
      const matching = api.entries.filter(({ entry }) => !status || entry.status === status);
      // By activity, the entry's last change stands in for it; equal times keep the list's order.
      if (query.get('sort') === 'activity') {
        matching.sort((a, b) => b.entry.updatedAt.localeCompare(a.entry.updatedAt));
      }
      const start = Number(query.get('cursor') ?? 0);
      const end = start + Number(query.get('limit') ?? PAGE);
      await route.fulfill({
        headers: inLanguage,
        json: {
          // As the API: series and anime say how far the user is; only DETAIL has episodes here.
          items: matching.slice(start, end).map((item) =>
            item.title.mediaType === 'tv' || item.title.mediaType === 'anime'
              ? {
                  ...item,
                  progress:
                    item.title.id === DETAIL.id
                      ? progressOf(api)
                      : { watchedCount: 0, airedCount: 0, next: null },
                }
              : item,
          ),
          nextCursor: end < matching.length ? String(end) : null,
        },
      });
    } else if (pathname === '/v1/me/services') {
      if (request.method() === 'PUT') {
        const { services } = request.postDataJSON() as { services: number[] };
        api.myServices = [...services];
      }
      await route.fulfill({ json: { services: [...api.myServices].sort((a, b) => a - b) } });
    } else if (pathname === '/v1/watch-providers') {
      const country = new URL(request.url()).searchParams.get('country') ?? '';
      await route.fulfill({ json: { country, services: api.providers[country] ?? [] } });
    } else if (pathname === '/v1/me/continue') {
      await route.fulfill({ headers: inLanguage, json: { items: api.continue } });
    } else if (pathname === '/v1/me/feed') {
      // As the API: where things stream only when asked for a country.
      const country = new URL(request.url()).searchParams.get('country');
      const feed = country
        ? api.feed
        : {
            aired: api.feed.aired.map((item) => ({ ...item, watchOn: null })),
            upcoming: api.feed.upcoming.map((item) => ({ ...item, watchOn: null })),
          };
      await route.fulfill({ headers: inLanguage, json: feed });
    } else if (pathname === '/v1/discover') {
      const { trending, books } = api.discover;
      await route.fulfill({ headers: inLanguage, json: { trending, books, unavailable: [] } });
    } else if (pathname === '/v1/me/discover') {
      // As the API: what's on the services only when some are chosen.
      const { trending, books, services } = api.discover;
      const country = new URL(request.url()).searchParams.get('country') ?? '';
      const hasServices = api.myServices.length > 0;
      await route.fulfill({
        headers: inLanguage,
        json: {
          trending,
          books,
          services: { titles: hasServices ? services : [], hasServices, country },
          unavailable: [],
        },
      });
    } else if (pathname === '/v1/search') {
      // As the API: each with who made it, known here for books only.
      // Asked in Spanish, its own titles are named in Spanish: Title 0 is Título 0.
      const items: SearchItem[] = api.titles.map((title) => ({
        ...title,
        ...(spanish && { name: title.name.replace(/^Title /, 'Título ') }),
        creators: title.mediaType === 'book' ? [{ name: `Author ${title.name}` }] : null,
      }));
      await route.fulfill({ headers: inLanguage, json: { items } });
    } else if (pathname.endsWith('/adaptations')) {
      // As the API: in the language asked, both empty where nothing is known.
      const titleId = pathname.split('/')[3] ?? '';
      const { basedOn, adaptations } = api.adaptations[titleId] ?? { basedOn: [], adaptations: [] };
      const named = (title: Title): Title =>
        spanish && title.id === BOOK.id ? { ...title, name: BOOK_IN_SPANISH } : title;
      await route.fulfill({
        headers: inLanguage,
        json: { basedOn: basedOn.map(named), adaptations } satisfies Adaptations,
      });
    } else if (pathname.endsWith('/series')) {
      // As the API: no series where nothing is known.
      const titleId = pathname.split('/')[3] ?? '';
      await route.fulfill({
        headers: inLanguage,
        json: api.series[titleId] ?? ({ name: null, total: 0, books: [] } satisfies SeriesBooks),
      });
    } else if (pathname.endsWith('/videos')) {
      const titleId = pathname.split('/')[3] ?? '';
      await route.fulfill({
        headers: inLanguage,
        json: {
          videos: api.videos[titleId] ?? [],
          fetchedAt: '2026-12-25T12:00:00.000Z',
        } satisfies TitleVideos,
      });
    } else if (pathname.endsWith('/watch')) {
      // As the API: empty lists and no link where nothing is known.
      const titleId = pathname.split('/')[3] ?? '';
      const country = new URL(request.url()).searchParams.get('country') ?? '';
      const there = api.watch[titleId]?.[country] ?? offers('', {});
      await route.fulfill({
        json: {
          country,
          ...there,
          link: there.link || null,
          fetchedAt: '2026-12-09T12:00:00.000Z',
          countries: Object.keys(api.watch[titleId] ?? {}).sort(),
        } satisfies WatchOptions,
      });
    } else {
      await new Promise((resolve) => setTimeout(resolve, api.titleDelay));
      const detail: Record<string, TitleDetail> = {
        [`/v1/titles/${BOOK.id}`]: spanish
          ? {
              ...api.book,
              name: BOOK_IN_SPANISH,
              synopsis: BOOK_SYNOPSIS_IN_SPANISH,
              synopsisLanguage: 'es-ES',
              synopsisSource: { name: 'Wikipedia' as const, url: BOOK_ARTICLE_IN_SPANISH },
            }
          : api.book,
        [`/v1/titles/${MERGED_ID}`]: api.book,
        [`/v1/titles/${FILM.id}`]: FILM,
        [`/v1/titles/${ADAPTATION.id}`]: ADAPTATION,
        [`/v1/titles/${SERIES_SECOND.id}`]: SERIES_SECOND,
      };
      await route.fulfill({
        headers: inLanguage,
        json: detail[pathname] ?? { ...DETAIL, status: api.seriesStatus },
      });
    }
  });
  return api;
}

/** A token shaped like Google's, which only the fake API reads. */
export function fakeToken(): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'RS256' })}.${part({ sub: '1', name: ANA.name })}.fake`;
}

/**
 * Google's script, faked: its button gives a token for Ana. What the page asked of it is kept in
 * window.fakeGoogle.
 */
export async function fakeGoogle(page: Page): Promise<void> {
  const token = fakeToken();
  await page.context().route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `
        window.fakeGoogle = { disabled: 0, config: null };
        window.google = { accounts: { id: {
          initialize(config) { window.fakeGoogle.config = config; },
          renderButton(parent) {
            const button = document.createElement('button');
            button.textContent = 'Continue as ${ANA.name}';
            button.onclick = () => window.fakeGoogle.config.callback({ credential: ${JSON.stringify(token)} });
            parent.append(button);
          },
          disableAutoSelect() { window.fakeGoogle.disabled++; },
        } } };
      `,
    }),
  );
}

/**
 * WebKit (Playwright 1.65, found 2026-12-08) hides cookies from caught requests, and ignores the
 * `set-cookie` of a faked answer. There the fake API reads, stores and clears the session cookie in
 * the browser itself, as the browser would. Chrome and Firefox still do it from the headers, so
 * they still catch a page that doesn't send the cookie, or an answer that doesn't set it.
 */
function isWebKit(page: Page): boolean {
  return page.context().browser()?.browserType().name() === 'webkit';
}

/** The session cookie the browser sends with a request. */
async function sessionCookie(page: Page, request: Request): Promise<string | undefined> {
  if (isWebKit(page)) {
    const cookies = await page.context().cookies(request.url());
    return cookies.find(({ name }) => name === SESSION_COOKIE)?.value;
  }
  return new RegExp(`(?:^|; )${SESSION_COOKIE}=([^;]*)`).exec(
    (await request.headerValue('cookie')) ?? '',
  )?.[1];
}

/**
 * As if Ana signed in earlier: the browser has the cookie of a session the fake API knows. Before
 * the page is opened.
 */
export async function haveSession(page: Page, api: Api): Promise<void> {
  const session = randomUUID();
  api.sessions.add(session);
  await page.context().addCookies([sessionCookieOf(session)]);
}

/** The cookie the API sets for a session, as the browser holds it. */
function sessionCookieOf(session: string): Parameters<BrowserContext['addCookies']>[0][number] {
  return {
    name: SESSION_COOKIE,
    value: session,
    // Not a URL: Chrome refuses a Secure cookie given for an http one, though it sends it there.
    domain: 'localhost',
    path: '/',
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
  };
}

/**
 * Errors in the page and its console, as they happen. Not the 401 that, on load, says there is no
 * session: Chrome logs it, but it is how the website finds out. Nor WebKit's "… due to access
 * control checks." about a request to the page's own origin: WebKit reports it when a reload
 * cancels a fetch still on its way (found 2026-12-13, about 1 reload in 10), though nothing failed;
 * a same-origin request has no access control to fail. One to another origin still counts.
 */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    const noSession =
      /status of 401/.test(message.text()) &&
      new URL(message.location().url || 'about:blank').pathname === '/v1/me';
    if (message.type() === 'error' && !noSession) errors.push(message.text());
  });
  page.on('pageerror', ({ message }) => {
    // WebKit shortens the URL to "/localhost:4174/v1/…"; the slashes keep :41745 apart.
    const ownHost = `/${new URL(page.url()).host}/`;
    const cancelled =
      message.endsWith('due to access control checks.') && message.includes(ownHost);
    if (!cancelled) errors.push(message);
  });
  return errors;
}

/** Every test gets a fake API: none can reach the real one, its database or TMDB. */
export const test = base.extend<{ api: Api }>({
  api: [async ({ page }, use) => use(await fakeApi(page)), { auto: true }],
});

export { expect } from '@playwright/test';

/** Every page, in the states that look different. */
/** A row's entry on the list, for import rows already there. */
const entryOf = (title: Title, more: Partial<LibraryItem['entry']> = {}): LibraryItem['entry'] => ({
  ...ENTRIES[0]!.entry,
  titleId: title.id,
  status: 'completed',
  ...more,
});

/** An import's rows with one in each group of the review, and a series with episodes. */
const REVIEW_ROWS: FakeImportRow[] = [
  {
    record: { name: 'Emma', year: 1996 },
    outcome: 'doubtful',
    candidates: [TITLES[4]!, TITLES[9]!],
  },
  { record: { name: 'Mansfield Park', creators: ['Jane Austen'] }, outcome: 'not_found' },
  {
    record: { name: 'Title 2', status: 'completed', rating: 8, finishedOn: '2024-03-02' },
    outcome: 'sure',
    title: TITLES[2],
  },
  {
    record: { name: 'Title 7', status: 'completed', finishedOn: '2024-03-02' },
    outcome: 'sure',
    title: TITLES[7],
    entry: entryOf(TITLES[7]!, { status: 'in_progress', finishedOn: '2023-01-15' }),
  },
  {
    record: { name: 'Breaking Bad', status: 'in_progress' },
    outcome: 'sure',
    title: DETAIL,
    episodes: { toMark: 24, notFound: [{ season: 3, first: 14, last: 16 }], notFoundCount: 3 },
  },
  {
    record: { name: 'Title 12', status: 'completed' },
    outcome: 'sure',
    title: TITLES[12],
    entry: entryOf(TITLES[12]!),
  },
  { record: { name: 'Title 13' }, outcome: 'sure', title: TITLES[13] },
];

/** The ids of the imports `importsForScreens` holds. */
export const IMPORT_IDS = {
  matching: '00000000-0000-4000-9000-0000000000a1',
  ready: '00000000-0000-4000-9000-0000000000a2',
  applied: '00000000-0000-4000-9000-0000000000a3',
};

/** Three imports made before: one being matched, one to review, one applied. A new one each call. */
export function importsForScreens(): FakeImports {
  return {
    ...fakeImports(),
    imports: [
      storedImport(IMPORT_IDS.matching, 'letterboxd', REVIEW_ROWS.slice(2), {
        // Matching for as long as the screen is open.
        readsLeft: 1_000_000,
        createdAt: '2026-12-26T09:00:00Z',
      }),
      storedImport(IMPORT_IDS.ready, 'tvtime', REVIEW_ROWS, {
        createdAt: '2026-12-25T10:00:00Z',
        choices: REVIEW_ROWS.map((_, index) => (index === 6 ? { skip: true } : {})),
        problems: [
          { row: 4, file: null, reason: 'no_name', detail: null },
          { row: 7, file: null, reason: 'bad_date', detail: null },
          { row: 9, file: null, reason: 'bad_date', detail: null },
        ],
      }),
      storedImport(IMPORT_IDS.applied, 'goodreads', REVIEW_ROWS, {
        applied: true,
        createdAt: '2026-12-20T10:00:00Z',
      }),
    ],
  };
}

/** Screens whose API holds `importsForScreens`, each test its own (as the fake changes them). */
/** The ids of the lists `withLists` holds. */
export const LIST_IDS = {
  ranked: '00000000-0000-4000-8000-0000000000c1',
  shared: '00000000-0000-4000-8000-0000000000c2',
  empty: '00000000-0000-4000-8000-0000000000c3',
};

/** A note long enough to need several lines, with a word too long for any. */
const LONG_NOTE =
  'Two hours of almost no dialogue and I never looked away. The last ten minutes are the best ' +
  'thing I saw all year: Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbau.';

/**
 * Three lists of the user, a new copy each time (the fake changes them): ranked with notes and a
 * description, shared by link, and empty with a long name.
 */
const withLists = (more: Partial<Api> = {}): Partial<Api> => ({
  ...more,
  get lists() {
    // From Title 1: Title 0 is Breaking Bad, which its page can then add.
    const ranked = storedList('Best of 2025', TITLES.slice(1, 8), '2026-12-03T10:00:00.000Z');
    ranked.items[0]!.note = LONG_NOTE;
    ranked.items[2]!.note = 'Season one only. The finale!';
    const shared = storedList(
      'Before the adaptation',
      TITLES.slice(18, 21),
      '2026-12-02T10:00:00.000Z',
    );
    shared.items[1]!.note = 'Read it first.';
    return {
      lists: [
        {
          ...ranked,
          id: LIST_IDS.ranked,
          ranked: true,
          description:
            'The ones I keep telling people about. Films, series and books together, best first.',
        },
        {
          ...shared,
          id: LIST_IDS.shared,
          visibility: 'link' as const,
          shareToken: 'q3Vb0nW1x9yTz8LmRk2PfA',
        },
        {
          ...storedList(
            'A list with a name long enough to need more than one line on a phone',
            [],
            '2026-12-01T10:00:00.000Z',
          ),
          id: LIST_IDS.empty,
        },
      ],
    };
  },
});

const withImports = (more: Partial<Api> = {}): Partial<Api> => ({
  ...more,
  get imports() {
    return importsForScreens();
  },
});

export const SCREENS: {
  name: string;
  path: string;
  api?: Partial<Api>;
  /** Recent searches this browser remembers. */
  recent?: string[];
  /** Signed in as Ana earlier: the browser has the cookie of a session. */
  signedIn?: boolean;
  /** The country this browser chose for where to watch. The browser's own if left out. */
  country?: string;
  /** A button pressed once the page is there, to show what it opens; several, one after another. */
  press?: string | string[];
}[] = [
  { name: 'Home', path: '/' },
  { name: 'Home, signed in', path: '/', signedIn: true },
  {
    name: 'Home, signed in, nothing to continue',
    path: '/',
    signedIn: true,
    api: { continue: [] },
  },
  { name: 'Search', path: '/search' },
  {
    name: 'Search with recent searches',
    path: '/search',
    recent: ['title', 'Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbau', 'dune'],
  },
  { name: 'Search with results', path: '/search?q=title' },
  { name: 'Search without results', path: '/search?q=title', api: { titles: [] } },
  { name: 'Search with an error', path: '/search?q=title', api: { failWith: 429 } },
  { name: 'Title', path: `/title/${DETAIL.id}` },
  { name: 'Title, signed in', path: `/title/${DETAIL.id}`, signedIn: true },
  { name: 'Title, its trailer playing', path: `/title/${DETAIL.id}`, press: 'Trailer 6 videos' },
  {
    name: 'Series, signed in, not on the list',
    path: `/title/${DETAIL.id}`,
    signedIn: true,
    api: { entries: ENTRIES.filter(({ title }) => title.id !== DETAIL.id) },
  },
  { name: 'Book, signed in', path: `/title/${BOOK.id}`, signedIn: true },
  {
    name: 'Book, signed in, on the list',
    path: `/title/${BOOK.id}`,
    signedIn: true,
    api: {
      entries: [{ entry: { ...READING_ENTRY, titleId: BOOK.id }, title: BOOK }, ...ENTRIES],
      reading: { currentPage: 120, pageTotal: 640 },
    },
  },
  {
    name: 'Book, signed in, rated',
    path: `/title/${BOOK.id}`,
    signedIn: true,
    api: {
      entries: [
        {
          entry: {
            ...READING_ENTRY,
            titleId: BOOK.id,
            status: 'completed',
            rating: { value: 9, parts: { writing: 10, characters: 9, pacing: 6 } },
          },
          title: BOOK,
        },
        ...ENTRIES,
      ],
    },
  },
  {
    name: 'Book, signed in, rated, its parts open',
    path: `/title/${BOOK.id}`,
    signedIn: true,
    api: {
      entries: [
        {
          entry: {
            ...READING_ENTRY,
            titleId: BOOK.id,
            status: 'completed',
            rating: { value: 9, parts: { writing: 10, characters: 9, pacing: 6 } },
          },
          title: BOOK,
        },
        ...ENTRIES,
      ],
    },
    press: 'Edit the parts',
  },
  { name: 'Film, signed in', path: `/title/${FILM.id}`, signedIn: true },
  { name: 'Film based on a book', path: `/title/${ADAPTATION.id}` },
  { name: 'Film, streaming nowhere', path: `/title/${FILM.id}`, api: { watch: {} } },
  {
    name: 'Film, signed in, on two of your services',
    path: `/title/${FILM.id}`,
    signedIn: true,
    country: 'ES',
    api: { myServices: [149, 1899] },
  },
  {
    name: 'Film, signed in, on the list',
    path: `/title/${FILM.id}`,
    signedIn: true,
    api: {
      entries: [
        {
          entry: { ...ENTRIES[0]!.entry, titleId: FILM.id, status: 'completed' },
          title: FILM,
        },
        ...ENTRIES,
      ],
    },
  },
  {
    name: 'Book in a series',
    path: `/title/${BOOK.id}`,
    api: { book: SERIES_FIRST, series: SERIES },
  },
  {
    name: 'Book in a long series',
    path: `/title/${BOOK.id}`,
    api: {
      book: { ...BOOK, series: { name: 'Geronimo Stilton', position: '35' } },
      series: LONG_SERIES,
    },
  },
  {
    name: 'Home, signed in, reading',
    path: '/',
    signedIn: true,
    api: { continue: [READING, ...CONTINUE] },
  },
  { name: 'Title not found', path: `/title/${DETAIL.id}`, api: { failWith: 404 } },
  { name: 'Title with an error', path: `/title/${DETAIL.id}`, api: { failWith: 500 } },
  { name: 'Feed', path: '/feed' },
  { name: 'Feed, signed in', path: '/feed', signedIn: true },
  {
    name: 'Feed, signed in, nothing new',
    path: '/feed',
    signedIn: true,
    api: { feed: { aired: [], upcoming: [] } },
  },
  { name: 'Library, signed in', path: '/library', signedIn: true },
  { name: 'Library, signed in, empty', path: '/library', signedIn: true, api: { entries: [] } },
  {
    name: 'Library, signed in, some rated',
    path: '/library',
    signedIn: true,
    api: {
      // Every other title, from 5 stars down, on every shelf and in the other list.
      entries: ENTRIES.map((item, index) =>
        index % 2 === 0
          ? { ...item, entry: { ...item.entry, rating: { value: 10 - (index % 10), parts: {} } } }
          : item,
      ),
    },
  },
  { name: 'Library', path: '/library' },
  { name: 'Discover', path: '/discover' },
  { name: 'Discover, signed in', path: '/discover', signedIn: true },
  {
    name: 'Discover, signed in, with services',
    path: '/discover',
    signedIn: true,
    api: { myServices: [8] },
  },
  { name: 'My services', path: '/services' },
  { name: 'My services, signed in', path: '/services', signedIn: true },
  {
    name: 'My services, signed in, some chosen',
    path: '/services',
    signedIn: true,
    api: { myServices: [8, 5020] },
  },
  {
    name: 'My services, signed in, in Spain',
    path: '/services',
    signedIn: true,
    country: 'ES',
    api: { myServices: [1899] },
  },
  { name: 'Import your lists', path: '/library/import' },
  {
    name: 'Import your lists, signed in',
    path: '/library/import',
    signedIn: true,
    api: withImports(),
  },
  {
    name: 'Import your lists, signed in, TV Time picked',
    path: '/library/import?source=tvtime',
    signedIn: true,
  },
  {
    name: 'Import your lists, signed in, Showly picked',
    path: '/library/import?source=showly',
    signedIn: true,
  },
  {
    name: 'Import your lists, signed in, deleting one',
    path: '/library/import',
    signedIn: true,
    api: withImports(),
    press: 'Delete TV Time · Dec 25, 2026',
  },
  {
    name: 'Import, being matched',
    path: `/library/import/${IMPORT_IDS.matching}`,
    signedIn: true,
    api: withImports(),
  },
  {
    name: 'Import, to review',
    path: `/library/import/${IMPORT_IDS.ready}`,
    signedIn: true,
    api: withImports(),
  },
  {
    name: 'Import, to review, finding a title',
    path: `/library/import/${IMPORT_IDS.ready}`,
    signedIn: true,
    api: withImports({ titles: TITLES }),
    press: 'Find it',
  },
  {
    name: 'Import, added',
    path: `/library/import/${IMPORT_IDS.applied}`,
    signedIn: true,
    api: withImports(),
  },
  { name: 'Home, signed in, with lists', path: '/', signedIn: true, api: withLists() },
  { name: 'Lists', path: '/lists' },
  { name: 'Lists, signed in', path: '/lists', signedIn: true, api: withLists() },
  { name: 'Lists, signed in, none yet', path: '/lists', signedIn: true },
  { name: 'List, ranked', path: `/lists/${LIST_IDS.ranked}`, signedIn: true, api: withLists() },
  {
    name: 'List, not ranked',
    path: `/lists/${LIST_IDS.shared}`,
    signedIn: true,
    api: withLists(),
  },
  { name: 'List, empty', path: `/lists/${LIST_IDS.empty}`, signedIn: true, api: withLists() },
  {
    name: 'List, a title’s menu open',
    path: `/lists/${LIST_IDS.ranked}`,
    signedIn: true,
    api: withLists(),
    press: 'More for Title 1',
  },
  {
    name: 'List, reordering',
    path: `/lists/${LIST_IDS.ranked}`,
    signedIn: true,
    api: withLists(),
    press: 'Reorder',
  },
  {
    name: 'List, adding from search',
    path: `/lists/${LIST_IDS.ranked}`,
    signedIn: true,
    api: withLists(),
    press: 'Add',
  },
  {
    name: 'List, writing a note',
    path: `/lists/${LIST_IDS.ranked}`,
    signedIn: true,
    api: withLists(),
    press: ['More for Title 1', 'Edit note'],
  },
  { name: 'List not found', path: `/lists/${LIST_IDS.ranked}`, signedIn: true },
  { name: 'Shared list', path: '/l/q3Vb0nW1x9yTz8LmRk2PfA', api: withLists() },
  {
    name: 'Shared list, signed in',
    path: '/l/q3Vb0nW1x9yTz8LmRk2PfA',
    signedIn: true,
    api: withLists(),
  },
  { name: 'Shared list, link off', path: '/l/q3Vb0nW1x9yTz8LmRk2PfA' },
  {
    name: 'List, shared by its link',
    path: `/lists/${LIST_IDS.shared}`,
    signedIn: true,
    api: withLists(),
    press: 'Copy link',
  },
  { name: 'List, signed out', path: `/lists/${LIST_IDS.ranked}` },
  { name: 'New list', path: '/lists/new', signedIn: true },
  { name: 'Edit list', path: `/lists/${LIST_IDS.ranked}/edit`, signedIn: true, api: withLists() },
  {
    name: 'Edit list, its delete question',
    path: `/lists/${LIST_IDS.ranked}/edit`,
    signedIn: true,
    api: withLists(),
    press: 'Delete list',
  },
  {
    name: 'Title, adding it to a list',
    path: `/title/${DETAIL.id}`,
    signedIn: true,
    api: withLists(),
    press: 'Add to list',
  },
  {
    name: 'Title, adding it to a ranked list',
    path: `/title/${DETAIL.id}`,
    signedIn: true,
    api: withLists(),
    press: ['Add to list', 'Best of 2025'],
  },
  { name: 'Page not found', path: '/nowhere' },
];

/** Opens a screen and waits until it has settled, with everything that can open, open. */
export async function openScreen(page: Page, api: Api, screen: (typeof SCREENS)[number]) {
  Object.assign(api, screen.api);
  if (screen.recent) {
    await page.addInitScript((recent) => {
      localStorage.setItem('trackr-recent-searches', JSON.stringify(recent));
    }, screen.recent);
  }
  if (screen.country) {
    await page.addInitScript((country) => {
      localStorage.setItem('trackr-country', country);
    }, screen.country);
  }
  if (screen.signedIn) {
    await fakeGoogle(page);
    await haveSession(page, api);
  }
  await page.goto(screen.path);
  await page.getByRole('heading', { level: 1 }).waitFor();
  if (screen.signedIn) {
    await page.getByRole('button', { name: /^Account of/ }).waitFor();
  }
  await page.waitForFunction(() => !document.querySelector('[data-testid$="-skeleton"]'));
  await page
    .locator('details')
    .evaluateAll((all) => all.forEach((details) => details.setAttribute('open', '')));
  for (const name of [screen.press ?? []].flat()) {
    await page.getByRole('button', { name }).click();
    // What it opened may load first.
    await page.waitForFunction(() => !document.querySelector('[data-testid$="-skeleton"]'));
  }
}
