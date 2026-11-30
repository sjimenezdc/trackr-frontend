import { Link, useLocation } from 'react-router';
import { DiscoverIcon, FeedIcon, HomeIcon, LibraryIcon } from '../../ui/icons/icons';
import styles from './TabNav.module.css';

/** `paths` are the pages that belong to the tab. A title's page belongs to none. */
const TABS = [
  { to: '/', label: 'Home', Icon: HomeIcon, paths: ['/', '/search'] },
  { to: '/feed', label: 'Feed', Icon: FeedIcon, paths: ['/feed'] },
  { to: '/library', label: 'Library', Icon: LibraryIcon, paths: ['/library'] },
  { to: '/discover', label: 'Discover', Icon: DiscoverIcon, paths: ['/discover'] },
];

export function TabNav() {
  // A trailing slash is the same page.
  const path = useLocation().pathname.replace(/(.)\/+$/, '$1');

  return (
    <nav className={styles.nav} aria-label="Main">
      <ul className={styles.tabs}>
        {TABS.map(({ to, label, Icon, paths }) => (
          <li key={to}>
            <Link
              className={styles.tab}
              to={to}
              aria-current={paths.includes(path) ? (path === to ? 'page' : 'true') : undefined}
            >
              <Icon />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
