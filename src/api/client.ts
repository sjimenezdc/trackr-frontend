import type { Problem } from './types';

/**
 * Anything that went wrong with a request. `status` is null if there was no answer at all.
 * `problem` is what the API said about it, if it said something.
 */
export class ApiError extends Error {
  override readonly name = 'ApiError';

  constructor(
    readonly status: number | null,
    readonly problem: Problem | null = null,
    options?: ErrorOptions,
  ) {
    super(
      problem?.detail ?? problem?.title ?? `Request failed (${status ?? 'no answer'})`,
      options,
    );
  }
}

export type Query = Record<string, string | number | undefined>;

/**
 * GETs JSON from the API. Throws ApiError, or the signal's reason (an AbortError) if it was
 * aborted, as that isn't a failure.
 */
export async function getJson<T>(path: string, query: Query, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(withQuery(path, query), {
      headers: { accept: 'application/json' },
      signal,
    });
  } catch (error) {
    signal?.throwIfAborted();
    throw new ApiError(null, null, { cause: error });
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    signal?.throwIfAborted();
    // Not JSON: not our API, e.g. an error page of a proxy.
    throw new ApiError(response.status, null, { cause: error });
  }
  if (!response.ok) {
    throw new ApiError(response.status, isProblem(body) ? body : null);
  }
  return body as T;
}

function withQuery(path: string, query: Query): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined) params.set(name, String(value));
  }
  return params.size > 0 ? `${path}?${params}` : path;
}

function isProblem(body: unknown): body is Problem {
  return (
    typeof body === 'object' &&
    body !== null &&
    'title' in body &&
    typeof body.title === 'string' &&
    'status' in body &&
    typeof body.status === 'number'
  );
}
