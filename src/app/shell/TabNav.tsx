import { Link, useLocation } from 'react-router';
import { useWords } from '../../lib/words/context';
import { DiscoverIcon, FeedIcon, HomeIcon, LibraryIcon } from '../../ui/icons/icons';
import styles from './TabNav.module.css';

/** `paths` are the pages that belong to the tab. A title's page belongs to none. */
const TABS = [
  { to: '/', label: 'home' as const, Icon: HomeIcon, paths: ['/', '/search'] },
  { to: '/feed', label: 'feed' as const, Icon: FeedIcon, paths: ['/feed'] },
  { to: '/library', label: 'library' as const, Icon: LibraryIcon, paths: ['/library'] },
  { to: '/discover', label: 'discover' as const, Icon: DiscoverIcon, paths: ['/discover'] },
];

export function TabNav() {
  // A trailing slash is the same page.
  const path = useLocation().pathname.replace(/(.)\/+$/, '$1');
  const { shell } = useWords();

  return (
    <nav className={styles.nav} aria-label={shell.mainNav}>
      <ul className={styles.tabs}>
        {TABS.map(({ to, label, Icon, paths }) => (
          <li key={to}>
            <Link
              className={styles.tab}
              to={to}
              aria-current={paths.includes(path) ? (path === to ? 'page' : 'true') : undefined}
            >
              <Icon />
              {shell[label]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
