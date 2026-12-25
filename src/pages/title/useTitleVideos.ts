import { getTitleVideos } from '../../api/videos';
import type { MediaType, Video } from '../../api/types';
import { useAsync } from '../../lib/useAsync';
import { useWords } from '../../lib/words/context';

/** Only films, series and anime have trailers (trailers.md D2). */
const WITH_VIDEOS: readonly MediaType[] = ['movie', 'tv', 'anime'];

/**
 * The title's videos, best first for the website's language, once loaded. Null while they load, if
 * they fail, and for books and manga: the button is extra, so it just isn't there (D13).
 */
export function useTitleVideos(titleId: string, mediaType: MediaType | null): Video[] | null {
  const { language } = useWords();
  // The order depends on the language, so another language asks again.
  const key =
    mediaType !== null && WITH_VIDEOS.includes(mediaType) ? `${titleId} ${language}` : null;
  const answer = useAsync(key, (signal) => getTitleVideos(titleId, signal));
  return answer.status === 'success' ? answer.data.videos : null;
}
