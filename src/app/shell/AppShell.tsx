import { useRef } from 'react';
import { Outlet, ScrollRestoration } from 'react-router';
import { useReloads, type Reloads } from '../../lib/reloads';
import { useWords } from '../../lib/words/context';
import { pageReloads } from '../language';
import styles from './AppShell.module.css';
import { Footer } from './Footer';
import { TabNav } from './TabNav';
import { TopBar } from './TopBar';
import { useFocusOnNavigation } from './useFocusOnNavigation';

interface Props {
  reloads?: Reloads;
}

/** What surrounds every page. */
export function AppShell({ reloads = pageReloads }: Props) {
  const main = useRef<HTMLElement>(null);
  useFocusOnNavigation(main);
  // A new key loads the page again, e.g. in the language just chosen.
  const reload = useReloads(reloads);
  const { shell } = useWords();

  return (
    <div className={styles.shell}>
      <a
        className={styles.skip}
        href="#content"
        onClick={(event) => {
          // Following the link would add a page to the history, and Back would only undo that.
          event.preventDefault();
          main.current?.focus();
        }}
      >
        {shell.skip}
      </a>
      <TopBar />
      <TabNav />
      <main ref={main} id="content" className={styles.main} tabIndex={-1}>
        <Outlet key={reload} />
      </main>
      <Footer />
      <ScrollRestoration />
    </div>
  );
}
