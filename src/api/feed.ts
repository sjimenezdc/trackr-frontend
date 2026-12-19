import { getJsonInLanguage, type InLanguage } from './client';
import type { FeedList } from './types';

/**
 * What is new and what is coming in the series on the user's list, and the language their titles
 * are in. Aired items come most recent first, upcoming ones soonest first.
 */
export function listFeed({ signal }: { signal?: AbortSignal } = {}): Promise<InLanguage<FeedList>> {
  return getJsonInLanguage<FeedList>('/v1/me/feed', {}, { signal });
}
