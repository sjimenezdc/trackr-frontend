import { getJson } from './client';
import type { operations } from './generated/openapi';
import type { ContinueItem } from './types';

type ContinueList = operations['listContinue']['responses']['200']['content']['application/json'];

/** The series the user is watching that have an episode next, most recent first. */
export async function listContinue(
  token: string,
  { signal }: { signal?: AbortSignal } = {},
): Promise<ContinueItem[]> {
  const { items } = await getJson<ContinueList>('/v1/me/continue', {}, { token, signal });
  return items;
}
