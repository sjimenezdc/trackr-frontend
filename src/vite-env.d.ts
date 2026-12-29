/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Google web client id, public. Without it, sign-in is not offered. See `.context/sign-in.md`. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  /**
   * The catalogue's languages, the default first, as the API's CATALOG_LANGUAGES: `en-US,es-ES`.
   * `en-US` if unset. See `../backend/.context/user-language.md` L6.
   */
  readonly VITE_CATALOG_LANGUAGES?: string;
  /**
   * Where the API is, as `https://api.example.com`: only for the app, whose own origin serves only
   * its files (`.env.android`). Unset on the website, which asks its own origin. See
   * `.context/mobile-app.md` D3.
   */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
