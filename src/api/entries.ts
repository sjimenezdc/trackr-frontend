import { deleteJson, getJson, getJsonInLanguage, putJson, type InLanguage } from './client';
import type { EntrySort, EntryStatus, LibraryEntry, LibraryEntryInput, LibraryPage } from './types';

export interface ListEntriesOptions {
  /** Only entries with this status. */
  status?: EntryStatus;
  /** Most recently added first (the API's default), or most recently active first. */
  sort?: EntrySort;
  /** `nextCursor` of the page before, asked with the same status and sort. */
  cursor?: string;
  /** How many at most; the API's default if left out. */
  limit?: number;
  signal?: AbortSignal;
}

/** One page of the user's list, with titles, in the order asked, and their language. */
export function listEntries({
  status,
  sort,
  cursor,
  limit,
  signal,
}: ListEntriesOptions = {}): Promise<InLanguage<LibraryPage>> {
  return getJsonInLanguage<LibraryPage>(
    '/v1/me/entries',
    { status, sort, cursor, limit },
    { signal },
  );
}

const path = (titleId: string) => `/v1/me/entries/${encodeURIComponent(titleId)}`;

/** The user's entry for the title, or null if it is not on their list. */
export async function getEntry(
  titleId: string,
  signal?: AbortSignal,
): Promise<LibraryEntry | null> {
  const { entry } = await getJson<{ entry?: LibraryEntry }>(path(titleId), {}, { signal });
  return entry ?? null;
}

/** Adds the title to the list, or replaces its entry: what is left out is cleared. */
export function setEntry(titleId: string, input: LibraryEntryInput): Promise<LibraryEntry> {
  return putJson<LibraryEntry>(path(titleId), input);
}

/** Removes the title from the list. Its watched episodes are kept. */
export function deleteEntry(titleId: string): Promise<void> {
  return deleteJson(path(titleId), undefined);
}
