import { getJson, putJson } from './client';
import type { WatchProvider } from './types';

/** Every streaming service of a country (`ES`), in TMDB's order for it. */
export async function listWatchProviders(
  country: string,
  signal?: AbortSignal,
): Promise<WatchProvider[]> {
  const { services } = await getJson<{ services: WatchProvider[] }>(
    '/v1/watch-providers',
    { country },
    { signal },
  );
  return services;
}

/** TMDB's ids of the signed-in user's services, smallest first. */
export async function getMyServices(signal?: AbortSignal): Promise<number[]> {
  const { services } = await getJson<{ services: number[] }>('/v1/me/services', {}, { signal });
  return services;
}

/** Replaces the user's services with these, and returns them as saved. */
export async function setMyServices(ids: readonly number[]): Promise<number[]> {
  const { services } = await putJson<{ services: number[] }>('/v1/me/services', {
    services: ids,
  });
  return services;
}
