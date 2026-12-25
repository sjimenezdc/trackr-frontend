import type { Import } from '../../api/types';
import { formatNumber, formatPlural } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import { problemsByReason } from './review';
import styles from './ImportProblems.module.css';

/** The file's problems by reason, folded (imports.md D14); nothing when there are none. */
export function ImportProblems({ found }: { found: Import }) {
  const words = useWords();
  if (found.problems.length === 0) return null;
  return (
    <details className={styles.problems}>
      <summary className={styles.summary}>
        {formatPlural(found.problems.length, words.imports.problems, words)}
      </summary>
      <ul className={styles.list}>
        {problemsByReason(found, words).map(({ reason, count }) => (
          <li key={reason}>
            {reason} ({formatNumber(count, words)})
          </li>
        ))}
      </ul>
    </details>
  );
}
