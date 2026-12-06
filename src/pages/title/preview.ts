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
export function asTitle(preview: TitlePreview): TitleDetail {
  return {
    ...preview,
    originalName: null,
    status: null,
    synopsis: null,
    genres: [],
    runtimeMinutes: null,
    score: null,
    completeness: 'stub',
    externalIds: {},
    credits: null,
    book: null,
    seasons: [],
  };
}
