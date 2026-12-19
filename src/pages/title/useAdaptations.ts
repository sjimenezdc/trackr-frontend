import { listAdaptations } from '../../api/catalog';
import type { Adaptations, MediaType } from '../../api/types';
import { useAsync } from '../../lib/useAsync';

/** Only films, series and books are linked to each other (adaptations.md AD-D9). */
const LINKED: readonly MediaType[] = ['movie', 'tv', 'book'];

/** What the title's links are, and the language their names are in. */
export interface AdaptationsLoad {
  adaptations: Adaptations;
  language: string | null;
}

/**
 * The books the title is based on, or what is based on it, once loaded. Null while it loads, if it
 * fails, and for anime and manga: the section is extra, so it just isn't there (AD-D11).
 */
export function useAdaptations(
  titleId: string,
  mediaType: MediaType | null,
): AdaptationsLoad | null {
  const key = mediaType !== null && LINKED.includes(mediaType) ? titleId : null;
  const answer = useAsync(key, (signal) => listAdaptations(titleId, signal));
  if (answer.status !== 'success') return null;
  return { adaptations: answer.data.data, language: answer.data.language };
}
