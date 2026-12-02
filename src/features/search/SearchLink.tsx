import { Link } from 'react-router';
import { SearchIcon } from '../../ui/icons/icons';
import styles from './SearchForm.module.css';

/** Looks like the search box, and opens the search page, as in design v3. */
export function SearchLink() {
  return (
    <Link className={`${styles.form} ${styles.link}`} to="/search">
      <span className={styles.icon}>
        <SearchIcon />
      </span>
      <span className={styles.placeholder}>Search titles…</span>
    </Link>
  );
}
