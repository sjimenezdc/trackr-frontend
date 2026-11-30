import { Link } from 'react-router';
import { Badge } from '../../ui/Badge';
import { Poster } from '../../ui/Poster';
import styles from './ContinueCard.module.css';

/** The card's own shape: the API has no progress yet. */
export interface ContinueItem {
  titleId: string;
  name: string;
  coverUrl: string | null;
  /** What it is, e.g. "Book" or "Series". */
  kind: string;
  activity: 'reading' | 'watching';
  /** Where they are, e.g. "Page 245 of 476". */
  position: string;
  /** From 0 to 100. */
  percent: number;
}

export function ContinueCard({ item }: { item: ContinueItem }) {
  return (
    <article className={styles.card}>
      <Poster id={item.titleId} name={item.name} coverUrl={item.coverUrl} />
      <Badge>{item.kind}</Badge>
      <h3 className={styles.name}>
        {/* Covers the whole card, so all of it can be clicked. */}
        <Link className={styles.link} to={`/title/${item.titleId}`}>
          {item.name}
        </Link>
      </h3>
      <p className={styles.position}>{item.position}</p>
      <progress
        className={styles.bar}
        data-activity={item.activity}
        aria-label={`Progress of ${item.name}`}
        max={100}
        value={item.percent}
      />
    </article>
  );
}
