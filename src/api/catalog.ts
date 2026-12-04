import { getJson } from './client';
import type { operations } from './generated/openapi';
import type { MediaType, TitleDetail } from './types';

type SearchResults = operations['searchCatalog']['responses']['200']['content']['application/json'];

export interface SearchParams {
  q: string;
  type?: MediaType;
  limit?: number;
}

/** Titles whose name matches, best first. */
export async function searchTitles(
  { q, type, limit }: SearchParams,
  signal?: AbortSignal,
): Promise<SearchResults['items']> {
  const { items } = await getJson<SearchResults>('/v1/search', { q, type, limit }, { signal });
  return items;
}

/** One title, with its credits, seasons and episodes. */
export function getTitle(id: string, signal?: AbortSignal): Promise<TitleDetail> {
  return getJson<TitleDetail>(`/v1/titles/${encodeURIComponent(id)}`, {}, { signal });
}
