import type { Route } from '@playwright/test';
import type {
  Import,
  ImportRow,
  ImportRowReview,
  ImportSource,
  LibraryEntry,
  Title,
} from '../src/api/types';

const MB = 1024 * 1024;

/** The sources the backend has, as `GET /v1/import-sources` answers. */
export const IMPORT_SOURCES: ImportSource[] = [
  {
    source: 'goodreads',
    mediaTypes: ['book'],
    fileType: 'csv',
    contentTypes: ['text/csv', 'application/vnd.ms-excel'],
    maxBytes: 5 * MB,
  },
  {
    source: 'letterboxd',
    mediaTypes: ['movie'],
    fileType: 'zip',
    contentTypes: ['application/zip', 'application/x-zip-compressed'],
    maxBytes: 5 * MB,
  },
  {
    source: 'imdb',
    mediaTypes: ['movie', 'tv'],
    fileType: 'csv',
    contentTypes: ['text/csv', 'application/vnd.ms-excel'],
    maxBytes: 5 * MB,
  },
  {
    source: 'tvtime',
    mediaTypes: ['tv', 'movie'],
    fileType: 'zip',
    contentTypes: ['application/zip', 'application/x-zip-compressed'],
    maxBytes: 20 * MB,
  },
  {
    source: 'showly',
    mediaTypes: ['tv', 'movie'],
    fileType: 'json',
    contentTypes: ['application/json', 'text/plain'],
    maxBytes: 20 * MB,
  },
];

/** What a made-up export holds, by row: the file's side, and what matching it finds. */
export interface FakeImportRow {
  record: Partial<ImportRow['record']> & { name: string };
  outcome: 'sure' | 'doubtful' | 'not_found';
  title?: Title;
  candidates?: Title[];
  /** The user's entry for its title, which makes it `on_list` (or `same`). */
  entry?: LibraryEntry;
  /** A series' watched episodes, as applying would mark them (TV Time). */
  episodes?: ImportRowReview['episodes'];
}

/** A row's choices as the fake keeps them: each input merged in. */
type Choice = Partial<ImportRow['choice']>;

/** The import endpoints' state, kept per test (`Api.imports`). */
export interface FakeImports {
  /** What an upload of each source holds. */
  exports: Record<string, FakeImportRow[]>;
  /** How many reads of a new import answer `matching` before it is `ready`. */
  matchingReads: number;
  /** What an upload answers instead, e.g. 409 or 422 with problems. */
  uploadFails: { status: number; body: unknown } | null;
  /** The bodies uploaded, as source, content type and size. */
  uploads: { source: string; contentType: string; size: number }[];
  /** The imports made, newest first. */
  imports: StoredImport[];
  /** Titles a row may be given that aren't its candidates, as found by searching. */
  catalog: Title[];
}

export interface StoredImport {
  import: Import;
  rows: FakeImportRow[];
  choices: Choice[];
  catalog: Title[];
  readsLeft: number;
  applied: boolean;
}

export function fakeImports(): FakeImports {
  return {
    exports: {},
    matchingReads: 1,
    uploadFails: null,
    uploads: [],
    imports: [],
    catalog: [],
  };
}

/**
 * An import made before the test, for screens that open one: ready (or `matching`, with
 * `readsLeft`), or applied.
 */
export function storedImport(
  id: string,
  source: string,
  rows: FakeImportRow[],
  more: Partial<Pick<StoredImport, 'readsLeft' | 'applied' | 'catalog' | 'choices'>> & {
    problems?: Import['problems'];
    createdAt?: string;
  } = {},
): StoredImport {
  const { problems = [], createdAt = '2026-12-25T10:00:00Z', ...rest } = more;
  return {
    import: {
      id,
      source,
      status: 'matching',
      rowCount: rows.length,
      counts: { pending: rows.length, sure: 0, doubtful: 0, notFound: 0, skipped: 0 },
      problems,
      createdAt,
      finishedAt: null,
    },
    rows,
    choices: rows.map(() => ({})),
    catalog: [],
    readsLeft: 0,
    applied: false,
    ...rest,
  };
}

/**
 * Answers the import endpoints (backend imports.md I5 to I9), simply: matching takes
 * `matchingReads` reads; a row's review is new, on the list (any entry) or same (an entry whose
 * status is the file's); applying counts what each row would do, and gives each title added to
 * `addToList`. Returns false for any other path.
 */
export async function answerImports(
  route: Route,
  pathname: string,
  state: FakeImports,
  addToList: (title: Title, status: ImportRow['record']['status']) => void = () => undefined,
): Promise<boolean> {
  const request = route.request();
  const method = request.method();
  const json = (body: unknown, status = 200) => route.fulfill({ status, json: body });
  const problem = (status: number, title: string) =>
    route.fulfill({
      status,
      contentType: 'application/problem+json',
      body: JSON.stringify({ type: 'about:blank', title, status }),
    });

  if (pathname === '/v1/import-sources') {
    await json({ sources: IMPORT_SOURCES });
    return true;
  }
  if (pathname === '/v1/me/imports') {
    if (method === 'POST') {
      const source = new URL(request.url()).searchParams.get('source') ?? '';
      state.uploads.push({
        source,
        contentType: (await request.headerValue('content-type')) ?? '',
        size: request.postDataBuffer()?.length ?? 0,
      });
      if (state.uploadFails) {
        await route.fulfill({
          status: state.uploadFails.status,
          contentType: 'application/problem+json',
          body: JSON.stringify(state.uploadFails.body),
        });
      } else if (state.imports.some((each) => each.import.status === 'matching' && !each.applied)) {
        await problem(409, 'You have an import being matched');
      } else {
        const rows = state.exports[source] ?? [];
        const stored: StoredImport = {
          import: {
            id: `00000000-0000-4000-9000-${String(state.imports.length + 1).padStart(12, '0')}`,
            source,
            status: 'matching',
            rowCount: rows.length,
            counts: { pending: rows.length, sure: 0, doubtful: 0, notFound: 0, skipped: 0 },
            problems: [],
            createdAt: '2026-12-25T10:00:00Z',
            finishedAt: null,
          },
          rows,
          choices: rows.map(() => ({})),
          catalog: state.catalog,
          readsLeft: state.matchingReads,
          applied: false,
        };
        state.imports.unshift(stored);
        await json(stored.import, 202);
      }
    } else {
      await json({ imports: state.imports.map(current) });
    }
    return true;
  }

  const match = /^\/v1\/me\/imports\/([^/]+)(?:\/(rows)\/(\d+)|\/(keep|apply))?$/.exec(pathname);
  if (!match) return false;
  const [, id, rows, position, action] = match;
  const stored = state.imports.find((each) => each.import.id === id);
  if (method === 'DELETE' && !rows && !action) {
    state.imports = state.imports.filter((each) => each !== stored);
    await route.fulfill({ status: 204 });
    return true;
  }
  if (!stored) {
    await problem(404, 'Not found');
    return true;
  }
  if (rows) {
    const index = Number(position);
    if (!stored.rows[index]) {
      await problem(404, 'Not found');
    } else if (current(stored).status !== 'ready') {
      await problem(409, 'Not ready');
    } else {
      stored.choices[index] = { ...stored.choices[index], ...(request.postDataJSON() as Choice) };
      await json(rowOf(stored, index));
    }
  } else if (action === 'keep') {
    const { keep } = request.postDataJSON() as { keep: 'mine' | 'imported' | 'defaults' };
    stored.choices = stored.choices.map((choice, index) => {
      if (!stored.rows[index]?.entry) return choice;
      return {
        ...choice,
        keep: keep === 'defaults' ? {} : { status: keep, dates: keep, rating: keep, notes: keep },
      };
    });
    await json(current(stored));
  } else if (action === 'apply') {
    if (current(stored).status === 'matching') {
      await problem(409, 'Still being matched');
    } else {
      if (!stored.applied) {
        stored.applied = true;
        stored.rows.forEach((_, index) => {
          const row = rowOf(stored, index);
          if (row.result?.outcome === 'added' && row.title) addToList(row.title, row.record.status);
        });
      }
      await json({ import: current(stored), results: resultsOf(stored) });
    }
  } else {
    const query = new URL(request.url()).searchParams;
    const from = Number(query.get('cursor') ?? 0);
    const limit = Number(query.get('limit') ?? 50);
    const ready = current(stored).status !== 'matching';
    const positions = stored.rows.map((_, index) => index).slice(from, from + limit);
    await json({
      import: current(stored),
      rows: positions.map((index) => (ready ? rowOf(stored, index) : pendingRow(stored, index))),
      nextCursor: from + limit < stored.rows.length ? String(from + limit) : null,
    });
    // Answered, then counted: `matchingReads` reads see it matching.
    if (stored.readsLeft > 0) stored.readsLeft -= 1;
  }
  return true;
}

/** The import as it is now: matched once its reads are used up. */
function current(stored: StoredImport): Import {
  const { import: base, rows } = stored;
  if (stored.readsLeft > 0) return base;
  const count = (outcome: FakeImportRow['outcome']) =>
    rows.filter((row, index) => row.outcome === outcome && !stored.choices[index]?.skip).length;
  return {
    ...base,
    status: stored.applied ? 'applied' : 'ready',
    counts: {
      pending: 0,
      sure: count('sure'),
      doubtful: count('doubtful'),
      notFound: count('not_found'),
      skipped: stored.choices.filter((choice) => choice.skip).length,
    },
    finishedAt: '2026-12-25T10:01:00Z',
  };
}

function recordOf(row: FakeImportRow): ImportRow['record'] {
  return {
    ids: [],
    creators: [],
    year: null,
    startedOn: null,
    finishedOn: null,
    notes: null,
    rating: null,
    review: null,
    episodes: [],
    ...row.record,
  };
}

function pendingRow(stored: StoredImport, index: number): ImportRow {
  const row = stored.rows[index]!;
  return {
    position: index,
    row: index + 2,
    file: null,
    record: recordOf(row),
    outcome: 'pending',
    candidates: [],
    choice: { skip: false, keep: {} },
    review: { state: 'pending', differences: {}, ratingNotApplied: false },
  };
}

function rowOf(stored: StoredImport, index: number): ImportRow {
  const row = stored.rows[index]!;
  const choice = stored.choices[index] ?? {};
  const title =
    (choice.titleId &&
      [row.title, ...(row.candidates ?? []), ...stored.catalog].find(
        (t) => t?.id === choice.titleId,
      )) ||
    (row.outcome === 'sure' ? row.title : undefined);
  const record = recordOf(row);
  return {
    position: index,
    row: index + 2,
    file: null,
    record,
    outcome: choice.skip ? 'skipped' : row.outcome,
    ...(title ? { title } : {}),
    candidates: row.candidates ?? [],
    choice: {
      skip: choice.skip ?? false,
      ...(title && choice.titleId ? { titleId: choice.titleId } : {}),
      ...(choice.status ? { status: choice.status } : {}),
      keep: { ...choice.keep },
    },
    review: reviewOf(row, record, choice, title),
    ...(stored.applied ? { result: resultOf(reviewOf(row, record, choice, title)) } : {}),
  };
}

function reviewOf(
  row: FakeImportRow,
  record: ImportRow['record'],
  choice: Choice,
  title: Title | undefined,
): ImportRowReview {
  const base = { differences: {}, ratingNotApplied: false };
  if (choice.skip) return { state: 'skipped', ...base };
  if (!title) return { state: 'unresolved', ...base };
  const episodes = row.episodes ? { episodes: row.episodes } : {};
  if (!row.entry) return { state: 'new', ...base, ...episodes };
  const entry = {
    status: row.entry.status,
    startedOn: row.entry.startedOn,
    finishedOn: row.entry.finishedOn,
    rating: row.entry.rating?.value ?? null,
    notes: row.entry.notes,
  };
  const imported = choice.status ?? record.status ?? 'planned';
  if (imported === entry.status && record.finishedOn === entry.finishedOn) {
    // New episodes are a change too.
    const state = (row.episodes?.toMark ?? 0) > 0 ? 'on_list' : 'same';
    return { state, entry, ...base, ...episodes };
  }
  const keepStatus = choice.keep?.status ?? 'mine';
  const keepDates = choice.keep?.dates ?? (entry.finishedOn === null ? 'imported' : 'mine');
  const dates = (side: 'mine' | 'imported') =>
    side === 'mine'
      ? { startedOn: entry.startedOn, finishedOn: entry.finishedOn }
      : { startedOn: record.startedOn, finishedOn: record.finishedOn };
  return {
    state: 'on_list',
    entry,
    differences: {
      ...(imported !== entry.status && {
        status: {
          mine: entry.status,
          imported,
          differs: true,
          choice: keepStatus,
          result: keepStatus === 'mine' ? entry.status : imported,
        },
      }),
      ...(record.finishedOn !== entry.finishedOn && {
        dates: {
          mine: dates('mine'),
          imported: dates('imported'),
          differs: entry.finishedOn !== null,
          choice: keepDates,
          result: dates(keepDates),
        },
      }),
    },
    ratingNotApplied: false,
    ...episodes,
  };
}

type Outcome = NonNullable<ImportRow['result']>['outcome'];

function resultOf(review: ImportRowReview): NonNullable<ImportRow['result']> {
  const outcome: Outcome =
    review.state === 'new'
      ? 'added'
      : review.state === 'on_list'
        ? 'updated'
        : review.state === 'same'
          ? 'same'
          : review.state === 'skipped'
            ? 'skipped'
            : 'unresolved';
  const marked = outcome === 'added' || outcome === 'updated';
  return {
    outcome,
    ratingNotApplied: false,
    episodesMarked: marked ? (review.episodes?.toMark ?? 0) : 0,
    episodesNotFound: marked ? (review.episodes?.notFoundCount ?? 0) : 0,
  };
}

function resultsOf(stored: StoredImport) {
  const results = {
    added: 0,
    updated: 0,
    kept: 0,
    same: 0,
    duplicate: 0,
    skipped: 0,
    unresolved: 0,
    ratingNotApplied: 0,
    episodesMarked: 0,
    episodesNotFound: 0,
  };
  stored.rows.forEach((_, index) => {
    const result = rowOf(stored, index).result!;
    results[result.outcome] += 1;
    results.episodesMarked += result.episodesMarked;
    results.episodesNotFound += result.episodesNotFound;
  });
  return results;
}
