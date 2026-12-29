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

const unauthorized = new Set<(path: string) => void>();

/**
 * Calls `listener` with the path of each request the API answers 401: no session, or it has
 * ended. Returns a function that stops it.
 */
export function onUnauthorized(listener: (path: string) => void): () => void {
  unauthorized.add(listener);
  return () => unauthorized.delete(listener);
}

let requestLanguage: string | null = null;

/**
 * Asks the API for the catalogue in `language` from now on (`Accept-Language`), or, with null,
 * in the browser's own languages, which the browser sends by itself.
 */
export function setRequestLanguage(language: string | null): void {
  requestLanguage = language;
}

let apiBaseUrl = '';

/**
 * Where the API is, as `https://api.example.com`, before every path. Empty on the website, which
 * asks its own origin. The app sets it, as its own origin serves only its files (mobile-app.md D3).
 */
export function setApiBaseUrl(url: string | undefined): void {
  apiBaseUrl = (url ?? '').replace(/\/+$/, '');
}

let bearerToken: string | null = null;

/**
 * The app's session token, sent as `Authorization: Bearer` from now on; null to stop sending it.
 * The website never sets one: its session is a cookie (mobile-app.md D4).
 */
export function setBearerToken(token: string | null): void {
  bearerToken = token;
}

/**
 * Who is signed in goes with every request: on the website as the session cookie, which the
 * browser sends to its own origin by itself; in the app as the bearer token given to
 * setBearerToken.
 */
export interface RequestOptions {
  signal?: AbortSignal;
}

/**
 * GETs JSON from the API. Throws ApiError, or the signal's reason (an AbortError) if it was
 * aborted, as that isn't a failure.
 */
export function getJson<T>(path: string, query: Query, options: RequestOptions = {}): Promise<T> {
  return send<T>(withQuery(path, query), { headers: requestHeaders() }, options.signal);
}

/** An answer, and the language its catalogue text is in, as `Content-Language` says. */
export interface InLanguage<T> {
  data: T;
  /** E.g. es-ES; null if the API didn't say. */
  language: string | null;
}

/** GETs JSON as getJson, with the language it is in. Throws as getJson. */
export async function getJsonInLanguage<T>(
  path: string,
  query: Query,
  options: RequestOptions = {},
): Promise<InLanguage<T>> {
  const { body, headers } = await exchange<T>(
    withQuery(path, query),
    { headers: requestHeaders() },
    options.signal,
  );
  return { data: body, language: headers.get('content-language') };
}

/** POSTs a JSON body. Returns as putJson, and throws as getJson. */
export function postJson<T = undefined>(
  path: string,
  body: unknown,
  options: RequestOptions = {},
): Promise<T> {
  return write<T>('POST', path, body, options);
}

/** PATCHes a JSON body. Returns as putJson, and throws as getJson. */
export function patchJson<T = undefined>(
  path: string,
  body: unknown,
  options: RequestOptions = {},
): Promise<T> {
  return write<T>('PATCH', path, body, options);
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

/**
 * POSTs a file as the body itself, not a form, with its content type (an import's upload). Returns
 * as putJson, and throws as getJson.
 */
export function postFile<T = undefined>(
  path: string,
  query: Query,
  file: Blob,
  contentType: string,
  { signal }: RequestOptions = {},
): Promise<T> {
  return send<T>(
    withQuery(path, query),
    { method: 'POST', headers: { ...requestHeaders(), 'content-type': contentType }, body: file },
    signal,
  );
}

function write<T>(
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body: unknown,
  { signal }: RequestOptions,
): Promise<T> {
  const withBody = body !== undefined;
  return send<T>(
    path,
    {
      method,
      headers: { ...requestHeaders(), ...(withBody && { 'content-type': 'application/json' }) },
      body: withBody ? JSON.stringify(body) : undefined,
    },
    signal,
  );
}

function requestHeaders(): Record<string, string> {
  return {
    accept: 'application/json',
    ...(requestLanguage !== null && { 'accept-language': requestLanguage }),
    ...(bearerToken !== null && { authorization: `Bearer ${bearerToken}` }),
  };
}

async function send<T>(url: string, init: RequestInit, signal?: AbortSignal): Promise<T> {
  return (await exchange<T>(url, init, signal)).body;
}

async function exchange<T>(
  url: string,
  init: RequestInit,
  signal?: AbortSignal,
): Promise<{ body: T; headers: Headers }> {
  let response: Response;
  try {
    response = await fetch(apiBaseUrl + url, { ...init, signal });
  } catch (error) {
    signal?.throwIfAborted();
    throw new ApiError(null, null, { cause: error });
  }
  if (response.status === 401) {
    const path = url.split('?')[0] ?? url;
    unauthorized.forEach((listener) => listener(path));
  }
  if (response.status === 204) {
    return { body: undefined as T, headers: response.headers };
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
  return { body: body as T, headers: response.headers };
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
