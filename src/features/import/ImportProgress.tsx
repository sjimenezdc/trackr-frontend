import type { Import } from '../../api/types';
import { useWords } from '../../lib/words/context';
import { matchedOf, progressText } from './review';
import styles from './ImportProgress.module.css';

/** How far matching is: a bar and "312 of 1204 matched" (imports.md D5). */
export function ImportProgress({ found }: { found: Import }) {
  const words = useWords();
  const { matched, total } = matchedOf(found);
  const text = progressText(found, words);
  return (
    <div className={styles.progress}>
      <progress className={styles.bar} max={total} value={matched} aria-label={text} />
      <p className={styles.text}>{text}</p>
      <p className={styles.help}>{words.imports.stillMatching}</p>
    </div>
  );
}
