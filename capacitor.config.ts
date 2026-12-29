import type { CapacitorConfig } from '@capacitor/cli';

// The Android (and later iOS) app: the same `dist/` the website serves, in a native shell
// (.context/mobile-app.md D1). `appId` is a placeholder until Trackr has a domain (D2): change it
// before the first release on Google Play, as it can't change after.
const config: CapacitorConfig = {
  appId: 'app.trackr.dev',
  appName: 'Trackr',
  webDir: 'dist',
};

export default config;
