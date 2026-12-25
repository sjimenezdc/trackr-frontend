import type { Page } from '@playwright/test';
import { expect, fakeGoogle, haveSession, test, TITLES } from './fixtures';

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
      ]).toEqual([401, ['goodreads', 'letterboxd', 'imdb', 'tvtime']]);
    });
  });
});
