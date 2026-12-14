import { Link, useMatches } from 'react-router';
import { useTheme } from '../../lib/theme';
import { useWords } from '../../lib/words/context';
import { BackIcon, MoonIcon, SunIcon } from '../../ui/icons/icons';
import { themeStore } from '../themeStore';
import { Account } from './Account';
import styles from './TopBar.module.css';
import { useGoBack } from './useGoBack';

/** What a route can say about itself in its `handle`. */
export interface RouteHandle {
  /** The page has a back button, which takes the place of the brand on small screens. */
  hasBack?: boolean;
}

export function TopBar() {
  const isDark = useTheme(themeStore) === 'dark';
  const { shell } = useWords();
  const goBack = useGoBack();
  const hasBack = useMatches().some(({ handle }) => (handle as RouteHandle | undefined)?.hasBack);

  return (
    <header className={styles.bar} data-back={hasBack || undefined}>
      {hasBack && (
        <button
          type="button"
          className={styles.iconButton}
          aria-label={shell.back}
          onClick={goBack}
        >
          <BackIcon />
        </button>
      )}
      <Link className={styles.brand} to="/">
        <span className={styles.mark} />
        Trackr
      </Link>
      <button
        type="button"
        className={`${styles.iconButton} ${styles.theme}`}
        aria-label={isDark ? shell.toLight : shell.toDark}
        onClick={themeStore.toggle}
      >
        {isDark ? <SunIcon /> : <MoonIcon />}
      </button>
      <Account />
    </header>
  );
}
