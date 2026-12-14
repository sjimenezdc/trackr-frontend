import { Link, type To } from 'react-router';
import { useWords } from '../../lib/words/context';
import { Section } from '../../ui/Section';
import styles from './RecentSearches.module.css';

interface Props {
  searches: readonly string[];
  /** Where each one leads. */
  toOf: (search: string) => To;
  onOpen: (search: string) => void;
  onClear: () => void;
}

/** This browser's last searches, to run again with one tap. */
export function RecentSearches({ searches, toOf, onOpen, onClear }: Props) {
  const { search: words } = useWords();
  return (
    <Section
      title={words.recent}
      action={
        <button
          type="button"
          className={styles.clear}
          aria-label={words.clearRecentLabel}
          onClick={onClear}
        >
          {words.clearRecent}
        </button>
      }
    >
      <ul className={styles.chips}>
        {searches.map((search) => (
          <li key={search}>
            {/* In place of this page in the history, so that Back still leaves search. */}
            <Link className={styles.chip} to={toOf(search)} replace onClick={() => onOpen(search)}>
              {search}
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
