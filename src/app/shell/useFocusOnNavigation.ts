import { useEffect, useRef, type RefObject } from 'react';
import { useLocation } from 'react-router';

/**
 * Moves focus to the new page's heading, so keyboard and screen reader users start there. Not
 * on the first page (the browser does that), nor when only the query changes: that would take
 * the focus away from someone typing a search. Nor when the new page gave the focus to something
 * of its own, such as a search box: its effects run before this one.
 */
export function useFocusOnNavigation(main: RefObject<HTMLElement | null>): void {
  const { pathname } = useLocation();
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) {
      return;
    }
    previous.current = pathname;
    const focused = document.activeElement;
    if (focused !== main.current && main.current?.contains(focused)) {
      return;
    }
    const heading = main.current?.querySelector<HTMLElement>('h1');
    if (heading) {
      heading.tabIndex = -1;
    }
    // A page that is still loading may have no heading yet.
    (heading ?? main.current)?.focus({ preventScroll: true });
  }, [pathname, main]);
}
