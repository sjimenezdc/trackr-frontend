import type { Page } from '@playwright/test';
import type { FakeImportRow } from './fakeImports';
import { DETAIL, expect, fakeGoogle, haveSession, test, TITLES } from './fixtures';
import {
  GOODREADS_EXPORT,
  IMDB_EXPORT,
  LETTERBOXD_EXPORT,
  SHOWLY_EXPORT,
  TVTIME_EXPORT,
} from './madeUpExports';

/** Calls the API from the page, as the website would, with the session's cookie. */
const call = (
  page: Page,
  path: string,
  init: { method?: string; type?: string; body?: string } = {},
) =>
  page.evaluate(
    async ({ path, init }) => {
      const response = await fetch(path, {
        method: init.method ?? 'GET',
        headers: init.type ? { 'content-type': init.type } : {},
        body: init.body,
      });
      return {
        status: response.status,
        body: response.status === 204 ? null : await response.json(),
      };
    },
    { path, init },
  );

/** A made-up Goodreads export: only the columns read, and two books. */
const GOODREADS = [
  'Book Id,Title,Author,ISBN13,My Rating,Date Read,Exclusive Shelf',
  '1,Title 2,Someone,,4,2024/03/02,read',
  '2,Emma,Someone,,0,,to-read',
].join('\n');

test.describe('The import page', () => {
  test.describe('when a Goodreads export is uploaded from Library', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      api.imports.exports.goodreads = [
        { record: { name: 'Title 2' }, outcome: 'sure', title: TITLES[2] },
        { record: { name: 'Emma' }, outcome: 'not_found' },
      ];
      api.imports.matchingReads = 100;
      await page.goto('/library');
      await page.getByRole('link', { name: 'Import your lists' }).click();
      await page.getByRole('radio', { name: /^Goodreads/ }).check();
      await page.getByLabel('Export file').setInputFiles({
        name: 'goodreads_library_export.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(GOODREADS),
      });
      await page.getByRole('button', { name: 'Upload' }).click();
    });

    test("should send it as Goodreads', and open the import", async ({ page, api }) => {
      await expect(page.getByText('Matching your titles…')).toBeVisible();
      expect([page.url().includes('/library/import/'), api.imports.uploads]).toEqual([
        true,
        [{ source: 'goodreads', contentType: 'text/csv', size: GOODREADS.length }],
      ]);
    });

    test('should list it under your imports, back on the page', async ({ page }) => {
      await expect(page.getByText('Matching your titles…')).toBeVisible();
      await page.getByRole('link', { name: '‹ Import your lists' }).click();

      await expect(page.getByRole('region', { name: 'Your imports' }).getByRole('link')).toHaveText(
        [/^Goodreads · /],
      );
    });
  });

  test.describe('when the export is matched, then ready', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      api.imports.exports.goodreads = [
        { record: { name: 'Title 2' }, outcome: 'sure', title: TITLES[2] },
        { record: { name: 'Emma' }, outcome: 'doubtful', candidates: [TITLES[4]!, TITLES[5]!] },
        { record: { name: 'Nowhere' }, outcome: 'not_found' },
        { record: { name: 'Title 3' }, outcome: 'sure', title: TITLES[3] },
      ];
      api.imports.matchingReads = 2;
      await page.goto('/library/import?source=goodreads');
      await page.getByLabel('Export file').setInputFiles({
        name: 'goodreads_library_export.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(GOODREADS),
      });
      await page.getByRole('button', { name: 'Upload' }).click();
    });

    test('should show the progress, then the groups with their counts', async ({ page }) => {
      await expect(page.getByRole('progressbar')).toBeVisible();

      await expect(page.getByRole('heading', { level: 2 })).toHaveText(
        ['To check 1', 'To add 2', 'Not found 1'],
        { timeout: 10_000 },
      );
      await expect(page.getByRole('progressbar')).toHaveCount(0);
    });
  });

  test.describe('when rows are checked', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      api.imports.exports.goodreads = [
        { record: { name: 'Emma' }, outcome: 'doubtful', candidates: [TITLES[4]!, TITLES[5]!] },
        { record: { name: 'Nowhere' }, outcome: 'not_found' },
        { record: { name: 'Title 3' }, outcome: 'sure', title: TITLES[3] },
      ];
      api.imports.catalog = TITLES;
      await page.goto('/library/import?source=goodreads');
      await page.getByLabel('Export file').setInputFiles({
        name: 'goodreads_library_export.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(GOODREADS),
      });
      await page.getByRole('button', { name: 'Upload' }).click();
      await page.getByRole('region', { name: 'To check' }).waitFor({ timeout: 10_000 });
    });

    test('should pick a candidate, find another by search, and leave one out', async ({ page }) => {
      const toAdd = page.getByRole('region', { name: 'To add' });

      await page
        .getByRole('button', { name: `This one: ${TITLES[5]!.name} (${TITLES[5]!.year})` })
        .click();
      await expect(toAdd.getByRole('listitem')).toHaveCount(2);
      await expect(page.getByRole('region', { name: 'To check' })).toHaveCount(0);

      await page.getByRole('button', { name: 'Find it' }).click();
      const sheet = page.getByRole('dialog', { name: 'Find “Nowhere”' });
      await sheet
        .getByRole('button', { name: `Choose: ${TITLES[7]!.name} (${TITLES[7]!.year})` })
        .click();
      await expect(sheet).toHaveCount(0);
      await expect(toAdd.getByRole('listitem')).toHaveCount(3);
      await expect(page.getByRole('region', { name: 'Not found' })).toHaveCount(0);

      await page.getByRole('button', { name: `Leave out: ${TITLES[3]!.name}` }).click();
      await expect(toAdd.getByRole('listitem')).toHaveCount(2);
      await expect(page.getByText('Left out 1')).toBeVisible();
    });
  });

  test.describe('when a title is already on the list with another finish date', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      api.imports.exports.goodreads = [
        {
          record: { name: 'Title 3', status: 'completed', finishedOn: '2024-03-02' },
          outcome: 'sure',
          title: TITLES[3],
          entry: {
            titleId: TITLES[3]!.id,
            status: 'completed',
            startedOn: null,
            finishedOn: '2023-01-15',
            notes: null,
            createdAt: '2023-01-15T10:00:00Z',
            updatedAt: '2023-01-15T10:00:00Z',
            currentPage: null,
            pageTotal: null,
            rating: null,
          },
        },
      ];
      await page.goto('/library/import?source=goodreads');
      await page.getByLabel('Export file').setInputFiles({
        name: 'goodreads_library_export.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(GOODREADS),
      });
      await page.getByRole('button', { name: 'Upload' }).click();
      await page.getByRole('region', { name: 'Already on your list' }).waitFor({ timeout: 10_000 });
    });

    test('should keep yours at first, and take the imported date once picked', async ({ page }) => {
      const dates = page.getByRole('group', { name: /^Dates/ });
      const onList = page.getByRole('region', { name: 'Already on your list' });
      await expect(dates.getByRole('radio', { name: /^Yours/ })).toBeChecked();

      await dates.getByRole('radio', { name: /^Imported/ }).click();

      await expect(dates.getByRole('radio', { name: /^Imported/ })).toBeChecked();
      await expect(onList.getByText('Completed · finished Mar 2, 2024')).toBeVisible();
    });
  });

  test.describe('when the titles are added', () => {
    // Not on the list yet: every one of TITLES is.
    const novel = { ...TITLES[0]!, id: 'imported-novel', name: 'An Imported Novel' };

    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      api.imports.exports.goodreads = [
        {
          record: { name: 'An Imported Novel', status: 'completed' },
          outcome: 'sure',
          title: novel,
        },
        { record: { name: 'Emma' }, outcome: 'doubtful', candidates: [TITLES[4]!, TITLES[5]!] },
      ];
      await page.goto('/library/import?source=goodreads');
      await page.getByLabel('Export file').setInputFiles({
        name: 'goodreads_library_export.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(GOODREADS),
      });
      await page.getByRole('button', { name: 'Upload' }).click();
      await page.getByRole('region', { name: 'To check' }).waitFor({ timeout: 10_000 });
    });

    test('should add them, say what was done, and find them in the Library', async ({ page }) => {
      await expect(page.getByText('1 to check will be left out')).toBeVisible();

      await page.getByRole('button', { name: 'Add 1 title' }).click();

      await expect(page.getByText('1 added · 1 not found')).toBeFocused();
      await expect(page.getByRole('region', { name: 'To check' })).toHaveCount(0);
      await page.getByRole('link', { name: 'See your Library' }).click();
      await expect(page).toHaveURL(/\/library$/);
      await expect(page.getByText('An Imported Novel').first()).toBeVisible();
    });
  });

  test.describe('when an import is deleted', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      api.imports.exports.goodreads = [
        { record: { name: 'Title 2' }, outcome: 'sure', title: TITLES[2] },
      ];
      await page.goto('/library/import?source=goodreads');
      await page.getByLabel('Export file').setInputFiles({
        name: 'goodreads_library_export.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(GOODREADS),
      });
      await page.getByRole('button', { name: 'Upload' }).click();
      await page.getByRole('region', { name: 'To add' }).waitFor({ timeout: 10_000 });
      await page.getByRole('link', { name: '‹ Import your lists' }).click();
    });

    test('should ask once, then take it off your imports', async ({ page, api }) => {
      const past = page.getByRole('region', { name: 'Your imports' });
      await past.getByRole('button', { name: /^Delete Goodreads · / }).click();
      await expect(
        past.getByText('Delete this import? What it added stays on your list.'),
      ).toBeVisible();

      await past.getByRole('button', { name: 'Delete', exact: true }).click();

      await expect(past).toHaveCount(0);
      expect(api.imports.imports).toEqual([]);
    });
  });

  test.describe('when the file is not an export of the service', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      api.imports.uploadFails = {
        status: 422,
        body: {
          type: 'about:blank',
          title: 'Nothing to import',
          status: 422,
          problems: [{ row: null, file: null, reason: 'not_this_source', detail: null }],
        },
      };
      await page.goto('/library/import?source=letterboxd');
      await page.getByLabel('Export file').setInputFiles({
        name: 'letterboxd.zip',
        mimeType: 'application/zip',
        buffer: Buffer.from('PK'),
      });
      await page.getByRole('button', { name: 'Upload' }).click();
    });

    test('should say why, and stay', async ({ page }) => {
      await expect(page.getByRole('alert')).toContainText('this isn’t an export from this service');
    });
  });
});

/** An entry for a title already on the list, finished on no day. */
const onList = (titleId: string): FakeImportRow['entry'] => ({
  titleId,
  status: 'completed',
  startedOn: null,
  finishedOn: null,
  notes: null,
  createdAt: '2023-01-15T10:00:00Z',
  updatedAt: '2023-01-15T10:00:00Z',
  currentPage: null,
  pageTotal: null,
  rating: null,
});

/**
 * Each source's made-up export, what matching finds in it (the rows its parser reads), what to do
 * in the review, and what applying then says.
 */
const EACH_SOURCE: {
  source: string;
  name: string;
  file: { name: string; mimeType: string; buffer: Buffer };
  rows: FakeImportRow[];
  review?: (page: Page) => Promise<void>;
  add: string;
  results: string;
}[] = [
  {
    source: 'goodreads',
    name: 'Goodreads',
    file: GOODREADS_EXPORT,
    rows: [
      {
        record: { name: 'Title 2', status: 'completed', rating: 8, finishedOn: '2024-03-02' },
        outcome: 'sure',
        title: TITLES[2],
      },
      { record: { name: 'Emma', status: 'planned' }, outcome: 'not_found' },
    ],
    add: 'Add 1 title',
    results: '1 added · 1 not found',
  },
  {
    source: 'letterboxd',
    name: 'Letterboxd',
    file: LETTERBOXD_EXPORT,
    rows: [
      {
        record: { name: 'Title 0', status: 'completed', rating: 9 },
        outcome: 'sure',
        title: TITLES[0],
      },
      {
        record: { name: 'Title 5', year: 2005, status: 'planned' },
        outcome: 'doubtful',
        candidates: [TITLES[5]!, TITLES[10]!],
      },
    ],
    review: (page) => page.getByRole('button', { name: 'This one: Title 5 (2005)' }).click(),
    add: 'Add 2 titles',
    results: '2 added',
  },
  {
    source: 'imdb',
    name: 'IMDb',
    file: IMDB_EXPORT,
    rows: [
      {
        record: { name: 'Title 0', status: 'completed', rating: 8, finishedOn: '2024-03-02' },
        outcome: 'sure',
        title: TITLES[0],
        entry: onList(TITLES[0]!.id),
      },
      {
        record: { name: 'Title 6', status: 'completed', rating: 7 },
        outcome: 'sure',
        title: TITLES[10],
      },
    ],
    add: 'Add 2 titles',
    results: '1 added · 1 updated',
  },
  {
    source: 'tvtime',
    name: 'TV Time',
    file: TVTIME_EXPORT,
    rows: [
      {
        record: { name: 'Breaking Bad', status: 'in_progress' },
        outcome: 'sure',
        title: DETAIL,
        episodes: { toMark: 3, notFound: [], notFoundCount: 0 },
      },
      { record: { name: 'Title 5', status: 'completed' }, outcome: 'sure', title: TITLES[5] },
    ],
    review: (page) => expect(page.getByText('Marks 3 episodes')).toBeVisible(),
    add: 'Add 2 titles',
    results: '2 added · 3 episodes marked',
  },
  {
    source: 'showly',
    name: 'Showly',
    file: SHOWLY_EXPORT,
    rows: [
      {
        record: { name: 'Breaking Bad', status: 'in_progress', rating: 10 },
        outcome: 'sure',
        title: DETAIL,
        episodes: { toMark: 3, notFound: [], notFoundCount: 0 },
      },
      {
        record: { name: 'Title 10', status: 'completed', rating: 9 },
        outcome: 'sure',
        title: TITLES[10],
      },
    ],
    review: (page) => expect(page.getByText('Marks 3 episodes')).toBeVisible(),
    add: 'Add 2 titles',
    results: '2 added · 3 episodes marked',
  },
];

test.describe('An import from each source', () => {
  for (const each of EACH_SOURCE) {
    test.describe(`when a made-up ${each.name} export is uploaded and added`, () => {
      test.beforeEach(async ({ page, api }) => {
        await fakeGoogle(page);
        await haveSession(page, api);
        api.imports.exports[each.source] = each.rows;
        await page.goto('/library/import');
        await page.getByRole('radio', { name: new RegExp(`^${each.name}`) }).click();
        await page.getByLabel('Export file').setInputFiles(each.file);
        await page.getByRole('button', { name: 'Upload' }).click();
        await page.getByRole('button', { name: /^Add \d+ titles?$/ }).waitFor({ timeout: 10_000 });
      });

      test('should send it as the service gives it, and add its titles', async ({ page, api }) => {
        await each.review?.(page);
        await page.getByRole('button', { name: each.add }).click();

        await expect(page.getByText(each.results, { exact: true })).toBeFocused();
        expect(api.imports.uploads).toEqual([
          { source: each.source, contentType: each.file.mimeType, size: each.file.buffer.length },
        ]);
      });
    });
  }
});

test.describe('Imports', () => {
  test.describe('when a made-up Goodreads export is uploaded', () => {
    test.beforeEach(async ({ page, api }) => {
      await fakeGoogle(page);
      await haveSession(page, api);
      api.imports.exports.goodreads = [
        {
          record: { name: 'Title 2', status: 'completed', finishedOn: '2024-03-02' },
          outcome: 'sure',
          title: TITLES[2],
        },
        { record: { name: 'Emma' }, outcome: 'doubtful', candidates: [TITLES[7]!, TITLES[12]!] },
        { record: { name: 'Nobody Knows' }, outcome: 'not_found' },
      ];
      await page.goto('/');
    });

    test('should be matching, then ready with its rows reviewed, and applied', async ({
      page,
      api,
    }) => {
      const started = await call(page, '/v1/me/imports?source=goodreads', {
        method: 'POST',
        type: 'text/csv',
        body: 'Book Id,Title\n1,Title 2\n',
      });
      const id = started.body.id as string;
      const matching = await call(page, `/v1/me/imports/${id}`);
      const ready = await call(page, `/v1/me/imports/${id}`);
      const chosen = await call(page, `/v1/me/imports/${id}/rows/1`, {
        method: 'PATCH',
        type: 'application/json',
        body: JSON.stringify({ titleId: TITLES[7]!.id }),
      });
      const applied = await call(page, `/v1/me/imports/${id}/apply`, { method: 'POST' });

      expect([started.status, started.body.status, api.imports.uploads]).toEqual([
        202,
        'matching',
        [{ source: 'goodreads', contentType: 'text/csv', size: 24 }],
      ]);
      expect([
        matching.body.import.status,
        matching.body.rows.map((row: { outcome: string }) => row.outcome),
      ]).toEqual(['matching', ['pending', 'pending', 'pending']]);
      expect(ready.body.rows.map((row: { review: { state: string } }) => row.review.state)).toEqual(
        ['new', 'unresolved', 'unresolved'],
      );
      expect([
        chosen.body.review.state,
        applied.body.import.status,
        applied.body.results,
      ]).toMatchObject(['new', 'applied', { added: 2, unresolved: 1 }]);
    });

    test('should refuse another upload while one is matching, and allow it once deleted', async ({
      page,
    }) => {
      const first = await call(page, '/v1/me/imports?source=goodreads', {
        method: 'POST',
        type: 'text/csv',
        body: 'x',
      });
      const second = await call(page, '/v1/me/imports?source=goodreads', {
        method: 'POST',
        type: 'text/csv',
        body: 'x',
      });
      const deleted = await call(page, `/v1/me/imports/${first.body.id}`, { method: 'DELETE' });
      const third = await call(page, '/v1/me/imports?source=goodreads', {
        method: 'POST',
        type: 'text/csv',
        body: 'x',
      });

      expect([second.status, deleted.status, third.status]).toEqual([409, 204, 202]);
    });
  });

  test.describe('when not signed in', () => {
    test('should answer 401, but list the sources', async ({ page }) => {
      await page.goto('/');

      expect([
        (await call(page, '/v1/me/imports')).status,
        (await call(page, '/v1/import-sources')).body.sources.map(
          (each: { source: string }) => each.source,
        ),
      ]).toEqual([401, ['goodreads', 'letterboxd', 'imdb', 'tvtime', 'showly']]);
    });
  });
});
