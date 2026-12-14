/** How each status of an entry on the list is called on screen, in the order they are shown. */
export const ENTRY_STATUSES = {
  in_progress: 'In progress',
  planned: 'Planned',
  completed: 'Completed',
  paused: 'Paused',
  dropped: 'Dropped',
  repeating: 'Repeating',
} as const;

export type EntryStatusName = keyof typeof ENTRY_STATUSES;

/**
 * The order to show a status in: most recently active first, as the last thing done to a title
 * is nearly always what put it there; planned titles, most recently added first, as nothing
 * happens to them until they are started (library-progress.md D9). Undefined is the API's default.
 */
export function sortOf(status: EntryStatusName): 'activity' | undefined {
  return status === 'planned' ? undefined : 'activity';
}

/**
 * Whether the title is finished, completed or being repeated: only then can it be rated
 * (rating-when-finished.md F1).
 */
export function isFinished(status: EntryStatusName): boolean {
  return status === 'completed' || status === 'repeating';
}

/** For text that comes from outside, like the address. */
export function isEntryStatus(text: string | null): text is EntryStatusName {
  return text !== null && Object.hasOwn(ENTRY_STATUSES, text);
}
