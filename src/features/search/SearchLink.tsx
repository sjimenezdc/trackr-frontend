import { Link } from 'react-router';
import { useWords } from '../../lib/words/context';
import { SearchIcon } from '../../ui/icons/icons';
import styles from './SearchForm.module.css';

/** Looks like the search box, and opens the search page, as in design v3. */
export function SearchLink() {
  const { search } = useWords();
  return (
    <Link className={`${styles.form} ${styles.link}`} to="/search">
      <span className={styles.icon}>
        <SearchIcon />
      </span>
      <span className={styles.placeholder}>{search.placeholder}</span>
    </Link>
  );
}
