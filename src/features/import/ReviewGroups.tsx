import { useState } from 'react';
import type { ImportRow } from '../../api/types';
import { formatNumber } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import { FOLDED_GROUPS, groupRows, type ReviewGroup } from './review';
import { KeepForAll, type KeepAll } from './KeepForAll';
import { ReviewRow, type RowActions } from './ReviewRow';
import styles from './ReviewGroups.module.css';

/** Rows shown at first in each group, and again with each "Show more". */
export const ROWS_SHOWN = 50;

/** The review: the rows by group, in order, each with its count (imports.md D6). */
type Actions = RowActions & { onKeepAll: (keep: KeepAll) => Promise<void> };

export function ReviewGroups({ rows, ...actions }: { rows: readonly ImportRow[] } & Actions) {
  return (
    <div className={styles.groups}>
      {groupRows(rows).map(([group, found]) => (
        <Group key={group} group={group} rows={found} {...actions} />
      ))}
    </div>
  );
}

function Group({
  group,
  rows,
  onKeepAll,
  ...actions
}: { group: ReviewGroup; rows: ImportRow[] } & Actions) {
  const words = useWords();
  const { imports } = words;
  const [shown, setShown] = useState(ROWS_SHOWN);
  const heading = (
    <>
      {imports.groups[group]}{' '}
      <span className={styles.count}>{formatNumber(rows.length, words)}</span>
    </>
  );
  const more = Math.min(rows.length - shown, ROWS_SHOWN);
  const body = (
    <>
      <p className={styles.help}>{imports.groupHelp[group]}</p>
      {group === 'onList' && <KeepForAll onKeepAll={onKeepAll} />}
      <ul className={styles.rows}>
        {rows.slice(0, shown).map((row) => (
          <ReviewRow key={row.position} row={row} {...actions} />
        ))}
      </ul>
      {more > 0 && (
        <button
          type="button"
          className={styles.more}
          onClick={() => setShown((count) => count + ROWS_SHOWN)}
        >
          {imports.showMore(formatNumber(more, words))}
        </button>
      )}
    </>
  );

  if (FOLDED_GROUPS.has(group)) {
    return (
      <details className={styles.group}>
        <summary className={styles.summary}>
          <h2 className={styles.title}>{heading}</h2>
        </summary>
        {body}
      </details>
    );
  }
  return (
    <section className={styles.group} aria-label={imports.groups[group]}>
      <h2 className={styles.title}>{heading}</h2>
      {body}
    </section>
  );
}
