import { getJsonInLanguage, type InLanguage } from './client';
import { getProgress, markWatched, unmarkWatched } from './progress';
import type { FeedItem, FeedList } from './types';

/**
 * What is new and what is coming in the series on the user's list and the films they plan to
 * watch, and the language their titles are in. Aired items come most recent first, upcoming ones
 * soonest first. With a `country`, each item says where it streams there (`watchOn`).
 */
export function listFeed({
  signal,
  country,
}: { signal?: AbortSignal; country?: string } = {}): Promise<InLanguage<FeedList>> {
  return getJsonInLanguage<FeedList>('/v1/me/feed', country ? { country } : {}, { signal });
}

/**
 * Marks the episodes of an aired item that are left to watch (feed.md N-D21), by number, and
 * resolves to what puts them back: unmarking those, and only those (N-D22). When some in its range
 * are already watched, asks which first, so that Undo leaves them watched.
 */
export async function markFeedItem(item: FeedItem): Promise<() => Promise<void>> {
  const { title, season, firstEpisode, lastEpisode, episodeCount } = item;
  if (season === null || firstEpisode === null || lastEpisode === null) {
    throw new Error('Only an item with episodes can be marked');
  }
  let numbers = Array.from({ length: lastEpisode - firstEpisode + 1 }, (_, i) => firstEpisode + i);
  if (episodeCount < numbers.length) {
    const { watched } = await getProgress(title.id);
    const seen = new Set(watched.filter((at) => at.season === season).map((at) => at.episode));
    numbers = numbers.filter((episode) => !seen.has(episode));
  }
  const episodes = numbers.map((episode) => ({ season, episode }));
  await markWatched(title.id, { episodes });
  return async () => {
    await unmarkWatched(title.id, { episodes });
  };
}
