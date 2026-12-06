import { createSessionStore } from '../lib/session';

/**
 * Who is signed in to the app. Unknown until Trackr says whether this browser has a session: see
 * `backend/.context/sessions.md`.
 */
export const sessionStore = createSessionStore({ status: 'unknown' });
