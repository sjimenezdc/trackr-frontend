/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Google web client id, public. Without it, sign-in is not offered. See `.context/sign-in.md`. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
