import { Capacitor, SystemBars } from '@capacitor/core';
import { goBackInApp } from './backButton';
import { followTheme } from './systemBars';
import { themeStore } from './themeStore';

/** What only the Android app needs (mobile-app.md B4). Does nothing on the website. */
export function startNativeShell(): void {
  if (!Capacitor.isNativePlatform()) return;

  // Lets the CSS tell the app from the website: the app hides its tab bar while you type.
  document.documentElement.dataset.app = '';
  followTheme(themeStore, (style) => SystemBars.setStyle({ style }));
  void import('@capacitor/app').then(({ App }) =>
    App.addListener('backButton', () => {
      goBackInApp(window, () => void App.exitApp());
    }),
  );
}
