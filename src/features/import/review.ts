import type { Import, ImportRow } from '../../api/types';
import type { EntryStatusName } from '../../lib/entryStatus';
import { formatDate, formatNumber, formatPlural } from '../../lib/format';
import type { Words } from '../../lib/words/index';

/** The review's groups, in the order shown (imports.md D6). */
export const REVIEW_GROUPS = ['check', 'onList', 'add', 'notFound', 'same', 'leftOut'] as const;
export type ReviewGroup = (typeof REVIEW_GROUPS)[number];

/** Groups folded at first: nothing to do there. */
export const FOLDED_GROUPS: ReadonlySet<ReviewGroup> = new Set(['same', 'leftOut']);

/**
 * Which group a row goes in, from what applying would do with it (`review.state`); null while it
 * is being matched. A row with no title chosen is to check if it was doubtful, else not found.
 */
export function groupOf(row: ImportRow): ReviewGroup | null {
  switch (row.review.state) {
    case 'pending':
      return null;
    case 'unresolved':
      return row.outcome === 'doubtful' ? 'check' : 'notFound';
    case 'skipped':
      return 'leftOut';
    case 'new':
      return 'add';
    case 'on_list':
      return 'onList';
    case 'same':
      return 'same';
  }
}

/** The rows by group, in the groups' order, each in file order; groups with none left out. */
export function groupRows(rows: readonly ImportRow[]): [ReviewGroup, ImportRow[]][] {
  const by = new Map<ReviewGroup, ImportRow[]>(REVIEW_GROUPS.map((group) => [group, []]));
  for (const row of rows) {
    const group = groupOf(row);
    if (group) by.get(group)!.push(row);
  }
  return REVIEW_GROUPS.flatMap((group) => {
    const found = by.get(group)!;
    return found.length > 0 ? [[group, found] as [ReviewGroup, ImportRow[]]] : [];
  });
}

/** How far matching is: rows matched of all (imports.md D5). */
export function matchedOf({ rowCount, counts }: Import): { matched: number; total: number } {
  return { matched: rowCount - counts.pending, total: rowCount };
}

/** "312 of 1204 matched". */
export function progressText(found: Import, words: Words): string {
  const { matched, total } = matchedOf(found);
  return words.imports.progress(formatNumber(matched, words), formatNumber(total, words));
}

/**
 * What applying does with a series' watched episodes (imports.md D11): "Marks 24 episodes",
 * "3 not found: S3 E14 to E16"; null for a row with none.
 */
export function episodesText(row: ImportRow, words: Words): string[] | null {
  const episodes = row.review.episodes;
  if (!episodes) return null;
  const { imports } = words;
  const lines = [
    episodes.toMark === 0
      ? imports.allWatched
      : formatPlural(episodes.toMark, imports.marks, words),
  ];
  if (episodes.notFoundCount > 0) {
    const ranges = episodes.notFound.map(({ season, first, last }) =>
      first === last ? imports.episode(season, first) : imports.episodes(season, first, last),
    );
    lines.push(
      `${formatPlural(episodes.notFoundCount, imports.episodesNotFound, words)}: ${ranges.join(', ')}`,
    );
  }
  return lines;
}

/** The import's problems by reason, most first (imports.md D14): "no name (2)". */
export function problemsByReason(found: Import, words: Words): { reason: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const { reason } of found.problems) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  return [...counts]
    .map(([reason, count]) => ({ reason: words.imports.reasons[reason] ?? reason, count }))
    .sort((a, b) => b.count - a.count);
}

/**
 * What the row will be on your list once applied: for a row on it, your entry with each
 * difference's result; else what applying saves, or what the file says.
 */
export function willOf({ record, review }: ImportRow): {
  status: EntryStatusName | undefined;
  finishedOn: string | null;
  rating: number | null;
} {
  const { entry, differences } = review;
  if (!entry)
    return { status: record.status, finishedOn: record.finishedOn, rating: record.rating };
  return {
    status: differences.status?.result ?? entry.status,
    finishedOn: differences.dates ? differences.dates.result.finishedOn : entry.finishedOn,
    rating: differences.rating ? differences.rating.result : entry.rating,
  };
}

/** "started Mar 1, 2024 · finished Mar 2, 2024", "No dates". */
export function datesText(
  { startedOn, finishedOn }: { startedOn: string | null; finishedOn: string | null },
  words: Words,
): string {
  const parts = [
    startedOn && words.imports.started(formatDate(startedOn, words)),
    finishedOn && words.imports.finished(formatDate(finishedOn, words)),
  ].filter(Boolean);
  if (parts.length === 0) return words.imports.noDates;
  const text = parts.join(' · ');
  return text.charAt(0).toLocaleUpperCase(words.language) + text.slice(1);
}
