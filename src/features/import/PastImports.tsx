import { Link } from 'react-router';
import type { Import } from '../../api/types';
import { formatPlural } from '../../lib/format';
import { importName } from './sources';
import { useWords } from '../../lib/words/context';
import styles from './PastImports.module.css';

/** The user's imports, newest first, each a link to it (imports.md D13). */
export function PastImports({ imports }: { imports: readonly Import[] }) {
  const words = useWords();

  return (
    <ul className={styles.list}>
      {imports.map((each) => (
        <li key={each.id} className={styles.item}>
          <Link className={styles.link} to={`/library/import/${each.id}`}>
            {importName(each, words)}
          </Link>
          <span className={styles.facts}>
            {words.imports.statuses[each.status]} ·{' '}
            {formatPlural(each.rowCount, words.imports.rows, words)}
          </span>
        </li>
      ))}
    </ul>
  );
}
