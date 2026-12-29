import { SystemBarsStyle } from '@capacitor/core';
import type { ThemeStore } from '../lib/theme';

/**
 * Keeps the phone's status bar readable in the app: light icons on the dark theme, dark icons on the
 * light one, after every change of theme. Returns what stops it.
 */
export function followTheme(
  theme: ThemeStore,
  setStyle: (style: SystemBarsStyle) => Promise<void>,
): () => void {
  const apply = () => {
    // DARK is the style for a dark page, so its icons are light.
    const style = theme.get() === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light;
    // A bar that keeps its old style is no reason to break the page.
    setStyle(style).catch(() => {});
  };
  apply();
  return theme.subscribe(apply);
}
