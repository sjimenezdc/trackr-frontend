import type { ImportRow } from '../../api/types';
import { formatDate, formatNames } from '../../lib/format';
import { ratingNumber, starsWords } from '../../lib/rating';
import { useWords } from '../../lib/words/context';
import { Poster } from '../../ui/Poster';
import { episodesText } from './review';
import styles from './ReviewRow.module.css';

/**
 * One row of the review (imports.md D7): its title when it has one, else what the file says; and
 * what it will be on your list, with the series' episodes (D11).
 */
export function ReviewRow({ row }: { row: ImportRow }) {
  const words = useWords();
  const { imports } = words;
  const { record, title, review } = row;
  const name = title?.name ?? record.name;
  const year = title ? title.year : record.year;
  const type = title?.mediaType ?? record.mediaType;
  const about = [
    type && words.mediaTypes[type].one,
    year,
    !title && record.creators.length > 0 && imports.by(formatNames(record.creators, 2, words)),
  ].filter(Boolean);
  // What applying saves; for a row without a title, what the file says.
  const will = review.entry ?? {
    status: record.status,
    finishedOn: record.finishedOn,
    rating: record.rating,
  };
  const episodes = episodesText(row, words);

  return (
    <li className={styles.row}>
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
            {will.rating !== null && will.rating !== undefined && (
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
    </li>
  );
}
