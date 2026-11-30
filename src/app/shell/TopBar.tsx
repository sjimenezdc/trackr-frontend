import { Link } from 'react-router';
import { useTheme } from '../../lib/theme';
import { MoonIcon, SunIcon } from '../../ui/icons/icons';
import { themeStore } from '../themeStore';
import styles from './TopBar.module.css';

export function TopBar() {
  const isDark = useTheme(themeStore) === 'dark';

  return (
    <header className={styles.bar}>
      <Link className={styles.brand} to="/">
        <span className={styles.mark} />
        Trackr
      </Link>
      <button
        type="button"
        className={styles.iconButton}
        aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        onClick={themeStore.toggle}
      >
        {isDark ? <SunIcon /> : <MoonIcon />}
      </button>
    </header>
  );
}
