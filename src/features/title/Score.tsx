import type { Title } from '../../api/types';
import { formatCount, formatScore } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import styles from './Score.module.css';

/** "★ 8.6 (340k)" on screen, and a sentence for screen readers. */
export function Score({ score }: { score: NonNullable<Title['score']> }) {
  const words = useWords();
  const value = formatScore(score.value, words);
  const votes = formatCount(score.votes, words);

  return (
    <span className={styles.score}>
      <span className="visually-hidden">
        {new Intl.PluralRules(words.language).select(score.votes) === 'one'
          ? words.title.rated.one(value, votes)
          : words.title.rated.other(value, votes)}
      </span>
      <span aria-hidden="true">
        <span className={styles.star}>★</span> <b>{value}</b> ({votes})
      </span>
    </span>
  );
}
