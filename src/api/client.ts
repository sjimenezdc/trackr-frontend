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

export interface RequestOptions {
  signal?: AbortSignal;
  /** The signed-in user's ID token. Never logged or put in a URL. */
  token?: string;
}

/**
 * GETs JSON from the API. Throws ApiError, or the signal's reason (an AbortError) if it was
 * aborted, as that isn't a failure.
 */
export function getJson<T>(path: string, query: Query, options: RequestOptions = {}): Promise<T> {
  return send<T>(withQuery(path, query), { headers: headers(options.token) }, options.signal);
}

/** PUTs a JSON body. Returns the answer, or undefined if there is none (204). Throws as getJson. */
export function putJson<T = undefined>(
  path: string,
  body: unknown,
  options: RequestOptions = {},
): Promise<T> {
  return write<T>('PUT', path, body, options);
}

/**
 * DELETEs, with a JSON body if one is given. Returns as putJson, and throws as getJson.
 * Some operations treat `{}` as "everything": never build the body from a value that can be
 * undefined.
 */
export function deleteJson<T = undefined>(
  path: string,
  body: unknown,
  options: RequestOptions = {},
): Promise<T> {
  return write<T>('DELETE', path, body, options);
}

function write<T>(
  method: 'PUT' | 'DELETE',
  path: string,
  body: unknown,
  { signal, token }: RequestOptions,
): Promise<T> {
  const withBody = body !== undefined;
  return send<T>(
    path,
    {
      method,
      headers: { ...headers(token), ...(withBody && { 'content-type': 'application/json' }) },
      body: withBody ? JSON.stringify(body) : undefined,
    },
    signal,
  );
}

function headers(token: string | undefined): Record<string, string> {
  return { accept: 'application/json', ...(token && { authorization: `Bearer ${token}` }) };
}

async function send<T>(url: string, init: RequestInit, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal });
  } catch (error) {
    signal?.throwIfAborted();
    throw new ApiError(null, null, { cause: error });
  }
  if (response.status === 204) {
    return undefined as T;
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
