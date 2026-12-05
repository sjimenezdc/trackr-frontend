import { deleteJson, getJson, putJson } from './client';
import type { EntryStatus, LibraryEntry, LibraryEntryInput, LibraryPage } from './types';

export interface ListEntriesOptions {
  /** Only entries with this status. */
  status?: EntryStatus;
  /** `nextCursor` of the page before. */
  cursor?: string;
  signal?: AbortSignal;
}

/** One page of the user's list, with titles, most recently added first. */
export function listEntries(
  token: string,
  { status, cursor, signal }: ListEntriesOptions = {},
): Promise<LibraryPage> {
  return getJson<LibraryPage>('/v1/me/entries', { status, cursor }, { token, signal });
}

const path = (titleId: string) => `/v1/me/entries/${encodeURIComponent(titleId)}`;

/** The user's entry for the title, or null if it is not on their list. */
export async function getEntry(
  token: string,
  titleId: string,
  signal?: AbortSignal,
): Promise<LibraryEntry | null> {
  const { entry } = await getJson<{ entry?: LibraryEntry }>(path(titleId), {}, { token, signal });
  return entry ?? null;
}

/** Adds the title to the list, or replaces its entry: what is left out is cleared. */
export function setEntry(
  token: string,
  titleId: string,
  input: LibraryEntryInput,
): Promise<LibraryEntry> {
  return putJson<LibraryEntry>(path(titleId), input, { token });
}

/** Removes the title from the list. Its watched episodes are kept. */
export function deleteEntry(token: string, titleId: string): Promise<void> {
  return deleteJson(path(titleId), undefined, { token });
}
