import { ApiError, deleteJson, getJson, patchJson, postJson } from './client';
import type { CreatedSession, Me, SessionInput } from './types';

/**
 * Signs in with Google's ID token: Trackr checks it and answers with the session cookie, which
 * the browser keeps and scripts can't read. The token isn't needed again.
 */
export async function startSession(idToken: string): Promise<Me> {
  const { user } = await postJson<CreatedSession>('/v1/sessions', { idToken });
  return user;
}

/** Who signed in to the app, and their session's token, for setBearerToken. */
export interface AppSession {
  user: Me;
  token: string;
}

/**
 * Signs the app in with Google's ID token. Trackr answers with the session's token instead of a
 * cookie: the app keeps it and sends it as a bearer (mobile-app.md D4). Throws ApiError as postJson,
 * and with the answer's status if it has no token.
 */
export async function startAppSession(idToken: string): Promise<AppSession> {
  const input: SessionInput = { idToken, client: 'app' };
  const { user, token } = await postJson<CreatedSession>('/v1/sessions', input);
  if (token === undefined) {
    throw new ApiError(201);
  }
  return { user, token };
}

/** Who the session belongs to. Throws ApiError 401 if there is no session. */
export function getMe(signal?: AbortSignal): Promise<Me> {
  return getJson<Me>('/v1/me', {}, { signal });
}

/**
 * Sets the account's catalogue language, one of those the API lists. Answers the account as
 * changed. Throws ApiError 422 for one it doesn't list.
 */
export function updateMe(language: string): Promise<Me> {
  return patchJson<Me>('/v1/me', { language });
}

/**
 * Ends this browser's session and clears its cookie, or the app's session of its bearer token.
 * Other devices stay signed in.
 */
export function endSession(): Promise<void> {
  return deleteJson('/v1/sessions/current', undefined);
}
