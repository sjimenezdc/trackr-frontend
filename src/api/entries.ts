import { getJson } from './client';
import type { EntryStatus, LibraryPage } from './types';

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
