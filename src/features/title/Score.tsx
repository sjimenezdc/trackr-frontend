import type { Title } from '../../api/types';
import { formatCount, formatScore } from '../../lib/format';
import styles from './Score.module.css';

/** "★ 8.6 (340k)" on screen, and a sentence for screen readers. */
export function Score({ score }: { score: NonNullable<Title['score']> }) {
  const value = formatScore(score.value);
  const votes = formatCount(score.votes);

  return (
    <span className={styles.score}>
      <span className="visually-hidden">
        {`Rated ${value} out of 10 by ${votes} ${score.votes === 1 ? 'person' : 'people'}`}
      </span>
      <span aria-hidden="true">
        <span className={styles.star}>★</span> <b>{value}</b> ({votes})
      </span>
    </span>
  );
}
