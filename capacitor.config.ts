import type { CapacitorConfig } from '@capacitor/cli';

// The Android (and later iOS) app: the same `dist/` the website serves, in a native shell
// (.context/mobile-app.md D1). `appId` is a placeholder until Trackr has a domain (D2): change it
// before the first release on Google Play, as it can't change after.
const config: CapacitorConfig = {
  appId: 'app.trackr.dev',
  appName: 'Trackr',
  webDir: 'dist',
  plugins: {
    // Google only (D7): the others' SDKs stay out of the app.
    SocialLogin: {
      providers: { google: true, facebook: false, apple: false, twitter: false },
      logLevel: 1,
    },
  },
};

export default config;
