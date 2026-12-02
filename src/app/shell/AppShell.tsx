import { useRef } from 'react';
import { Outlet, ScrollRestoration } from 'react-router';
import styles from './AppShell.module.css';
import { Footer } from './Footer';
import { TabNav } from './TabNav';
import { TopBar } from './TopBar';
import { useFocusOnNavigation } from './useFocusOnNavigation';

/** What surrounds every page. */
export function AppShell() {
  const main = useRef<HTMLElement>(null);
  useFocusOnNavigation(main);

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
        Skip to content
      </a>
      <TopBar />
      <TabNav />
      <main ref={main} id="content" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </div>
  );
}
