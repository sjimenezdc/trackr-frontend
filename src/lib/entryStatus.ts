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

/** For text that comes from outside, like the address. */
export function isEntryStatus(text: string | null): text is EntryStatusName {
  return text !== null && Object.hasOwn(ENTRY_STATUSES, text);
}
