import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

/** index.html reads this key too, before the page is painted. */
export const THEME_KEY = 'trackr-theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

export interface ThemeStore {
  get(): Theme;
  toggle(): void;
  subscribe(listener: () => void): () => void;
}

/**
 * Follows the operating system until someone picks a theme; from then on, that choice wins.
 * Applies the theme as data-theme on <html>.
 */
export function createThemeStore(win: Window): ThemeStore {
  const system = win.matchMedia(DARK_QUERY);
  const listeners = new Set<() => void>();
  let chosen = readChoice(win);

  const get = (): Theme => chosen ?? (system.matches ? 'dark' : 'light');
  const update = (): void => {
    win.document.documentElement.dataset.theme = get();
    listeners.forEach((listener) => listener());
  };

  system.addEventListener('change', update);
  // Another tab changed it (or cleared the storage, which has no key).
  win.addEventListener('storage', (event) => {
    if (event.key === THEME_KEY || event.key === null) {
      chosen = readChoice(win);
      update();
    }
  });
  update();

  return {
    get,
    toggle() {
      chosen = get() === 'dark' ? 'light' : 'dark';
      saveChoice(win, chosen);
      update();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

// Storage can throw: blocked cookies, private windows, full disk. The theme then lasts until
// the page is closed.
function readChoice(win: Window): Theme | null {
  try {
    const value = win.localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function saveChoice(win: Window, theme: Theme): void {
  try {
    win.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Nothing to do.
  }
}

export function useTheme(store: ThemeStore): Theme {
  return useSyncExternalStore(store.subscribe, store.get);
}
