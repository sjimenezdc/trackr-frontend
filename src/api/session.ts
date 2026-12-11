import { deleteJson, getJson, patchJson, postJson } from './client';
import type { Me } from './types';

/**
 * Signs in with Google's ID token: Trackr checks it and answers with the session cookie, which
 * the browser keeps and scripts can't read. The token isn't needed again.
 */
export async function startSession(idToken: string): Promise<Me> {
  const { user } = await postJson<{ user: Me }>('/v1/sessions', { idToken });
  return user;
}

/** Who the session cookie belongs to. Throws ApiError 401 if there is no session. */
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

/** Ends this browser's session and clears its cookie. Other devices stay signed in. */
export function endSession(): Promise<void> {
  return deleteJson('/v1/sessions/current', undefined);
}
