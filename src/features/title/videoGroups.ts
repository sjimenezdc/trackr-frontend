import type { Video } from '../../api/types';

/** How the sheet lists a title's videos (trailers.md D7), each in the API's order. */
export interface VideoGroups {
  /** Trailers and teasers that aren't vertical. */
  trailers: Video[];
  /** Every vertical video. */
  shorts: Video[];
  /** The rest. */
  more: Video[];
}

/** A null shape counts as wide. */
export function groupVideos(videos: readonly Video[]): VideoGroups {
  const groups: VideoGroups = { trailers: [], shorts: [], more: [] };
  for (const video of videos) {
    if (video.shape === 'vertical') groups.shorts.push(video);
    else if (video.type === 'trailer' || video.type === 'teaser') groups.trailers.push(video);
    else groups.more.push(video);
  }
  return groups;
}

/**
 * The video the button opens (D8): the first trailer, else the first of the other wide videos.
 * Shorts are left to V6: until then a title with only Shorts has no button.
 */
export function firstVideo({ trailers, more }: VideoGroups): Video | null {
  return trailers[0] ?? more[0] ?? null;
}
