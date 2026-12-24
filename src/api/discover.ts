import { getJsonInLanguage, type InLanguage } from './client';
import type { DiscoverList, MyDiscover } from './types';

/**
 * The week's trending films and series, and books, for anyone (discover.md DI-D10), and the
 * language their titles are in. A row whose source failed is empty and named in `unavailable`.
 */
export function listDiscover({ signal }: { signal?: AbortSignal } = {}): Promise<
  InLanguage<DiscoverList>
> {
  return getJsonInLanguage<DiscoverList>('/v1/discover', {}, { signal });
}

/**
 * The trending rows and what's recent on the signed-in user's services in `country`, without the
 * titles on their list, and the language their titles are in.
 */
export function listMyDiscover({
  country,
  signal,
}: {
  country: string;
  signal?: AbortSignal;
}): Promise<InLanguage<MyDiscover>> {
  return getJsonInLanguage<MyDiscover>('/v1/me/discover', { country }, { signal });
}
