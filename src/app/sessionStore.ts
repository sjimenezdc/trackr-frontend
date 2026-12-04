import { createSessionStore } from '../lib/session';

/** Who is signed in to the app. In memory only: see `.context/sign-in.md`, decision D1. */
export const sessionStore = createSessionStore();
