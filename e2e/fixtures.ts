import { test as base, type Page } from '@playwright/test';
import type { Title, TitleDetail } from '../src/api/types';

const COVER = 'https://image.tmdb.org/t/p/w500/cover.jpg';

const aTitle = (index: number): Title => ({
  id: `00000000-0000-4000-8000-0000000000${10 + index}`,
  mediaType: (['movie', 'tv', 'book', 'anime', 'manga'] as const)[index % 5] ?? 'movie',
  name: `Title ${index}`,
  originalName: null,
  year: 2000 + index,
  status: 'released',
  synopsis: null,
  coverUrl: index % 2 === 0 ? COVER : null,
  genres: [],
  runtimeMinutes: null,
  score: null,
  completeness: 'basic',
  externalIds: {},
});

export const TITLES: Title[] = [
  ...Array.from({ length: 18 }, (_, index) => aTitle(index)),
  {
    ...aTitle(18),
    name: 'Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft',
  },
  { ...aTitle(19), name: 'A name that goes on and on, '.repeat(6), year: null },
];

/** A title with everything, and with names that are hard to fit. */
export const DETAIL: TitleDetail = {
  // Title 0 of the results, with a cover. A series, as both are wide.
  ...aTitle(0),
  mediaType: 'tv',
  name: 'Breaking Bad',
  originalName: 'Donaudampfschifffahrtselektrizitätenhauptbetriebswerk',
  synopsis: 'A chemistry teacher turns to crime. '.repeat(20),
  genres: ['Drama', 'Crime', 'Science Fiction & Fantasy', 'Documentary'],
  runtimeMinutes: 166,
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

export interface Api {
  /** Answers every request with this status, until it is null. */
  failWith: number | null;
  titles: Title[];
  /** How long a title takes to arrive, in ms. */
  titleDelay: number;
  /** The requests it got, as path and query. */
  requests: string[];
}

async function fakeApi(page: Page): Promise<Api> {
  const api: Api = { failWith: null, titles: TITLES, titleDelay: 0, requests: [] };

  // First the widest: what no route below takes must not reach the network.
  await page.route('**/*', (route) =>
    new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort(),
  );
  await page.route('https://image.tmdb.org/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="750"><rect width="500" height="750" fill="#335"/></svg>',
    }),
  );
  await page.route('**/v1/**', async (route) => {
    const { pathname, search } = new URL(route.request().url());
    api.requests.push(pathname + search);
    if (api.failWith !== null) {
      const problem = { type: 'about:blank', title: 'Problem', status: api.failWith };
      await route.fulfill({ status: api.failWith, json: problem });
    } else if (pathname === '/v1/search') {
      await route.fulfill({ json: { items: api.titles } });
    } else {
      await new Promise((resolve) => setTimeout(resolve, api.titleDelay));
      await route.fulfill({ json: DETAIL });
    }
  });
  return api;
}

/** Every test gets a fake API: none can reach the real one, its database or TMDB. */
export const test = base.extend<{ api: Api }>({
  api: [async ({ page }, use) => use(await fakeApi(page)), { auto: true }],
});

export { expect } from '@playwright/test';

/** Every page, in the states that look different. */
export const SCREENS: {
  name: string;
  path: string;
  api?: Partial<Api>;
  /** Recent searches this browser remembers. */
  recent?: string[];
}[] = [
  { name: 'Home', path: '/' },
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
  { name: 'Title not found', path: `/title/${DETAIL.id}`, api: { failWith: 404 } },
  { name: 'Title with an error', path: `/title/${DETAIL.id}`, api: { failWith: 500 } },
  { name: 'Feed', path: '/feed' },
  { name: 'Library', path: '/library' },
  { name: 'Discover', path: '/discover' },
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
  await page.goto(screen.path);
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.waitForFunction(() => !document.querySelector('[data-testid$="-skeleton"]'));
  await page
    .locator('details')
    .evaluateAll((all) => all.forEach((details) => details.setAttribute('open', '')));
}
