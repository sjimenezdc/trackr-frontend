import type { TitleDetail, TitlePreview } from '../../api/types';
import { isMediaType } from '../../lib/mediaType';

/**
 * What the link to this page passed in the history state, if it is about this title. It comes
 * from the browser and can be from an older version or another page, so every field is checked.
 */
export function previewFrom(state: unknown, titleId: string): TitlePreview | null {
  if (typeof state !== 'object' || state === null || !('preview' in state)) return null;
  const preview: unknown = state.preview;
  if (typeof preview !== 'object' || preview === null) return null;
  const { id, mediaType, name, year, coverUrl } = preview as Record<string, unknown>;

  const isValid =
    id === titleId &&
    typeof mediaType === 'string' &&
    isMediaType(mediaType) &&
    typeof name === 'string' &&
    name.trim() !== '' &&
    (year === null || (typeof year === 'number' && Number.isInteger(year))) &&
    (coverUrl === null || (typeof coverUrl === 'string' && coverUrl.startsWith('https://')));
  return isValid ? { id, mediaType, name, year, coverUrl } : null;
}

/** A title with only what the preview knows: the rest is empty, never made up. */
export function asTitle({ mediaType, ...preview }: TitlePreview): TitleDetail {
  const common = {
    ...preview,
    originalName: null,
    status: null,
    synopsis: null,
    synopsisLanguage: null,
    synopsisSource: null,
    genres: [],
    score: null,
    completeness: 'stub' as const,
    externalIds: {},
    credits: null,
  };
  switch (mediaType) {
    case 'movie':
      return { ...common, mediaType, runtimeMinutes: null };
    case 'tv':
      return { ...common, mediaType, seasons: [] };
    case 'book':
      return {
        ...common,
        mediaType,
        pageCount: null,
        series: null,
        otherNames: [],
        originalLanguage: null,
        editionCount: null,
        readers: null,
        characters: [],
        places: [],
        wikipedia: null,
        authors: [],
      };
    case 'anime':
      return { ...common, mediaType, format: null, runtimeMinutes: null, seasons: [] };
    case 'manga':
      return { ...common, mediaType };
  }
}
