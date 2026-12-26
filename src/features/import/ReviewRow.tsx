import { useState } from 'react';
import type { ImportRow, ImportRowChoiceInput, Title } from '../../api/types';
import { formatDate, formatNames } from '../../lib/format';
import { ratingNumber, starsWords } from '../../lib/rating';
import { useWords } from '../../lib/words/context';
import { Poster } from '../../ui/Poster';
import { Differences } from './Differences';
import { episodesText, groupOf, willOf } from './review';
import styles from './ReviewRow.module.css';

export interface RowActions {
  /** Saves one choice; rejects if it couldn't be saved. */
  onChoose: (row: ImportRow, choice: ImportRowChoiceInput) => Promise<void>;
  /** Opens the search for this row's title ("None of these", "Find it"). */
  onFind: (row: ImportRow) => void;
}

/**
 * One row of the review (imports.md D7): its title when it has one, else what the file says; and
 * what it will be on your list, with the series' episodes (D11). A doubtful row offers its
 * candidates (D8); any row can be left out and put back.
 */
export function ReviewRow({ row, onChoose, onFind }: { row: ImportRow } & RowActions) {
  const words = useWords();
  const { imports } = words;
  const { record, title, review } = row;
  const group = groupOf(row);
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const name = title?.name ?? record.name;
  const year = title ? title.year : record.year;
  const type = title?.mediaType ?? record.mediaType;
  const about = [
    type && words.mediaTypes[type].one,
    year,
    !title && record.creators.length > 0 && imports.by(formatNames(record.creators, 2, words)),
  ].filter(Boolean);
  const will = willOf(row);
  const episodes = episodesText(row, words);

  const choose = async (choice: ImportRowChoiceInput) => {
    setBusy(true);
    setFailed(false);
    try {
      await onChoose(row, choice);
      setChanging(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  // The candidates are offered while the row is to check, or when "Change" is pressed.
  const offered = row.candidates.length > 0 && (group === 'check' || changing);
  // A title from a choice (or a doubtful match's) can be changed.
  const changeable =
    !offered && group !== 'leftOut' && title !== undefined && row.candidates.length > 0;

  return (
    // Focus follows a row to its new group (rowId): its buttons go with it.
    <li className={styles.row} id={rowId(row.position)} tabIndex={-1} aria-label={name}>
      <div className={styles.main}>
        <span className={styles.cover}>
          <Poster
            id={title?.id ?? `${row.position}`}
            name={name}
            coverUrl={title?.coverUrl ?? null}
          />
        </span>
        <span className={styles.text}>
          <span className={styles.name}>{name}</span>
          {about.length > 0 && <span className={styles.about}>{about.join(' · ')}</span>}
          {will.status && (
            <span className={styles.will}>
              {review.state === 'same'
                ? imports.onListAs(words.entry.statuses[will.status])
                : words.entry.statuses[will.status]}
              {will.finishedOn && ` · ${imports.finished(formatDate(will.finishedOn, words))}`}
              {will.rating !== null && (
                <>
                  {' · '}
                  <span aria-hidden="true">★ {ratingNumber(will.rating)}</span>
                  <span className="visually-hidden">{starsWords(will.rating, words)}</span>
                </>
              )}
            </span>
          )}
          {episodes?.map((line) => (
            <span key={line} className={styles.will}>
              {line}
            </span>
          ))}
        </span>
      </div>
      {review.state === 'on_list' && (
        <Differences row={row} busy={busy} onKeep={(keep) => void choose({ keep })} />
      )}
      {review.ratingNotApplied && <p className={styles.note}>{imports.ratingLater}</p>}
      {offered && (
        <div className={styles.candidates}>
          <p className={styles.couldBe}>{imports.couldBe}</p>
          <ul className={styles.cards}>
            {row.candidates.map((candidate) => (
              <Candidate
                key={candidate.id}
                title={candidate}
                busy={busy}
                onPick={() => void choose({ titleId: candidate.id })}
              />
            ))}
          </ul>
        </div>
      )}
      {group !== null && (
        <div className={styles.actions}>
          {offered && (
            <button
              type="button"
              className={styles.action}
              disabled={busy}
              onClick={() => onFind(row)}
            >
              {imports.noneOfThese}
            </button>
          )}
          {group === 'notFound' && (
            <button
              type="button"
              className={styles.action}
              disabled={busy}
              onClick={() => onFind(row)}
            >
              {imports.findIt}
            </button>
          )}
          {changeable && (
            <button
              type="button"
              className={styles.action}
              disabled={busy}
              aria-label={`${imports.change}: ${name}`}
              onClick={() => setChanging(true)}
            >
              {imports.change}
            </button>
          )}
          <button
            type="button"
            className={styles.action}
            disabled={busy}
            aria-label={`${group === 'leftOut' ? imports.putBack : imports.leaveOut}: ${name}`}
            onClick={() => void choose({ skip: group !== 'leftOut' })}
          >
            {group === 'leftOut' ? imports.putBack : imports.leaveOut}
          </button>
        </div>
      )}
      {failed && (
        <p className={styles.error} role="alert">
          {imports.chooseFailed}
        </p>
      )}
    </li>
  );
}

function Candidate({ title, busy, onPick }: { title: Title; busy: boolean; onPick: () => void }) {
  const words = useWords();
  return (
    <li className={styles.card}>
      <span className={styles.cardCover}>
        <Poster id={title.id} name={title.name} coverUrl={title.coverUrl} />
      </span>
      <span className={styles.cardName}>{title.name}</span>
      <span className={styles.about}>
        {[words.mediaTypes[title.mediaType].one, title.year].filter(Boolean).join(' · ')}
      </span>
      <button
        type="button"
        className={styles.pick}
        disabled={busy}
        aria-label={`${words.imports.thisOne}: ${named(title)}`}
        onClick={onPick}
      >
        {words.imports.thisOne}
      </button>
    </li>
  );
}

/** "Emma (1996)": a title's name, and its year to tell it from others of that name. */
export function named({ name, year }: { name: string; year: number | null }): string {
  return year ? `${name} (${year})` : name;
}

/** The id of a row's element, for focus to follow it. */
export function rowId(position: number): string {
  return `import-row-${position}`;
}
