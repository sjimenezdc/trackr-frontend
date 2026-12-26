import { useId } from 'react';
import type { ImportKeepChoices, ImportRow } from '../../api/types';
import { ratingNumber, starsWords } from '../../lib/rating';
import { useWords } from '../../lib/words/context';
import type { Words } from '../../lib/words/index';
import { datesText } from './review';
import styles from './Differences.module.css';

type Kind = keyof ImportKeepChoices;
const KINDS: readonly Kind[] = ['status', 'dates', 'rating', 'notes'];

/**
 * What differs between your entry and the file's, one line each (imports.md D9): "Yours" and
 * "Imported" as two radio buttons (notes: "Both" too), the API's default picked, and "Differs"
 * when both sides are set.
 */
export function Differences({
  row,
  busy,
  onKeep,
}: {
  row: ImportRow;
  busy: boolean;
  onKeep: (keep: ImportKeepChoices) => void;
}) {
  const words = useWords();
  const { differences } = row.review;
  const shown = KINDS.filter((kind) => differences[kind]);
  if (shown.length === 0) return null;
  return (
    <div className={styles.differences}>
      {shown.map((kind) => (
        <Difference key={kind} kind={kind} row={row} busy={busy} onKeep={onKeep} words={words} />
      ))}
    </div>
  );
}

function Difference({
  kind,
  row,
  busy,
  onKeep,
  words,
}: {
  kind: Kind;
  row: ImportRow;
  busy: boolean;
  onKeep: (keep: ImportKeepChoices) => void;
  words: Words;
}) {
  const { imports } = words;
  const name = useId();
  const difference = row.review.differences[kind]!;
  const sides: {
    value: 'mine' | 'imported' | 'both';
    label: string;
    text: string;
    rating?: number | null;
  }[] = [
    { value: 'mine', label: imports.yours, ...said(kind, difference.mine, words) },
    { value: 'imported', label: imports.imported, ...said(kind, difference.imported, words) },
    ...(kind === 'notes' ? [{ value: 'both' as const, label: imports.both, text: '' }] : []),
  ];
  return (
    <fieldset className={styles.difference} disabled={busy}>
      <legend className={styles.legend}>
        {imports.differences[kind]}
        {difference.differs && <span className={styles.differs}>{imports.differs}</span>}
      </legend>
      <div className={styles.sides} data-sides={sides.length}>
        {sides.map((side) => (
          <label key={side.value} className={styles.side}>
            <input
              className={styles.radio}
              type="radio"
              name={name}
              value={side.value}
              checked={difference.choice === side.value}
              onChange={() => onKeep({ [kind]: side.value })}
            />
            <span className={styles.sideLabel}>{side.label}</span>
            {side.rating != null ? (
              <span className={styles.value}>
                <span aria-hidden="true">★ {ratingNumber(side.rating)}</span>
                <span className="visually-hidden">{starsWords(side.rating, words)}</span>
              </span>
            ) : (
              side.text && <span className={styles.value}>{side.text}</span>
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** One side of a difference, in words; a rating as a number, to show as stars. */
function said(kind: Kind, value: unknown, words: Words): { text: string; rating?: number | null } {
  const { imports } = words;
  switch (kind) {
    case 'status':
      return { text: words.entry.statuses[value as keyof Words['entry']['statuses']] };
    case 'dates':
      return {
        text: datesText(value as { startedOn: string | null; finishedOn: string | null }, words),
      };
    case 'rating':
      return value === null ? { text: imports.noRating } : { text: '', rating: value as number };
    case 'notes':
      return { text: (value as string | null) ?? imports.noNotes };
  }
}
