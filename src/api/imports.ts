import { ApiError, deleteJson, getJson, patchJson, postFile, postJson } from './client';
import type {
  Import,
  ImportApplied,
  ImportDetail,
  ImportKeepAllInput,
  ImportProblem,
  ImportRow,
  ImportRowChoiceInput,
  ImportSource,
} from './types';

const imports = '/v1/me/imports';
const path = (importId: string) => `${imports}/${encodeURIComponent(importId)}`;

/** The services the user can import from, in the order to offer them (`listImportSources`). */
export async function listImportSources(signal?: AbortSignal): Promise<ImportSource[]> {
  const { sources } = await getJson<{ sources: ImportSource[] }>(
    '/v1/import-sources',
    {},
    { signal },
  );
  return sources;
}

/** The user's imports, newest first, without their rows (`listImports`). */
export async function listImports(signal?: AbortSignal): Promise<Import[]> {
  return (await getJson<{ imports: Import[] }>(imports, {}, { signal })).imports;
}

/**
 * Uploads a service's export as it is (`startImport`), sent as `contentType` (one of the source's).
 * Returns the import, `matching`. Throws ApiError: 409 while another is being matched, 413 too
 * large, 422 with nothing to import (see `rejectedProblems`).
 */
export function startImport(
  source: string,
  file: Blob,
  contentType: string,
  signal?: AbortSignal,
): Promise<Import> {
  return postFile<Import>(imports, { source }, file, contentType, { signal });
}

export interface ImportPageOptions {
  /** `nextCursor` of the page before. */
  cursor?: string;
  /** How many rows at most, up to 200; the API's default if left out. */
  limit?: number;
  signal?: AbortSignal;
}

/** The import and one page of its rows, in file order (`getImport`). */
export function getImport(
  importId: string,
  { cursor, limit, signal }: ImportPageOptions = {},
): Promise<ImportDetail> {
  return getJson<ImportDetail>(path(importId), { cursor, limit }, { signal });
}

/** Makes one choice for a row, keeping its others; returns the row reviewed again (`chooseImportRow`). */
export function chooseImportRow(
  importId: string,
  position: number,
  choice: ImportRowChoiceInput,
): Promise<ImportRow> {
  return patchJson<ImportRow>(`${path(importId)}/rows/${position}`, choice);
}

/** Keeps the list's, the file's, or the defaults, for every row on the list (`keepForAllImportRows`). */
export function keepForAllImportRows(
  importId: string,
  keep: ImportKeepAllInput['keep'],
): Promise<Import> {
  return postJson<Import>(`${path(importId)}/keep`, { keep });
}

/** Adds the import's titles to the list; answers the same if applied already (`applyImport`). */
export function applyImport(importId: string): Promise<ImportApplied> {
  return postJson<ImportApplied>(`${path(importId)}/apply`, undefined);
}

/** Deletes the import and its rows, never what it added; also if there is none (`deleteImport`). */
export function deleteImport(importId: string): Promise<void> {
  return deleteJson(path(importId), undefined);
}

/** Why an upload had nothing to import (a 422 from `startImport`); empty for any other error. */
export function rejectedProblems(error: unknown): ImportProblem[] {
  if (!(error instanceof ApiError) || error.status !== 422 || !error.problem) return [];
  const { problems } = error.problem as { problems?: unknown };
  return Array.isArray(problems) ? (problems as ImportProblem[]) : [];
}
