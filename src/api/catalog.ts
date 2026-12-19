import { getJsonInLanguage, type InLanguage } from './client';
import type { operations } from './generated/openapi';
import type { Adaptations, MediaType, SeriesBooks, TitleDetail } from './types';

type SearchResults = operations['searchCatalog']['responses']['200']['content']['application/json'];

export interface SearchParams {
  q: string;
  type?: MediaType;
  limit?: number;
}

/** Titles whose name matches, best first, and the language they are listed in. */
export async function searchTitles(
  { q, type, limit }: SearchParams,
  signal?: AbortSignal,
): Promise<InLanguage<SearchResults['items']>> {
  const { data, language } = await getJsonInLanguage<SearchResults>(
    '/v1/search',
    { q, type, limit },
    { signal },
  );
  return { data: data.items, language };
}

/** One title, with its credits, seasons and episodes, and the language it is in. */
export function getTitle(id: string, signal?: AbortSignal): Promise<InLanguage<TitleDetail>> {
  return getJsonInLanguage<TitleDetail>(`/v1/titles/${encodeURIComponent(id)}`, {}, { signal });
}

/**
 * The books a film or series is based on, or the films and series based on a book, and the
 * language their names are in. Both lists are empty for anime and manga.
 */
export function listAdaptations(
  id: string,
  signal?: AbortSignal,
): Promise<InLanguage<Adaptations>> {
  return getJsonInLanguage<Adaptations>(
    `/v1/titles/${encodeURIComponent(id)}/adaptations`,
    {},
    { signal },
  );
}

/**
 * A book's series, its books in order (at most 30, around this one), and the language their names
 * are in. No name and no books for a book in no series, or anything else.
 */
export function getBookSeries(id: string, signal?: AbortSignal): Promise<InLanguage<SeriesBooks>> {
  return getJsonInLanguage<SeriesBooks>(
    `/v1/titles/${encodeURIComponent(id)}/series`,
    {},
    { signal },
  );
}
