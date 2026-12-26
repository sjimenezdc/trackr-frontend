import type { Import, ImportSource } from '../../api/types';
import { formatDate } from '../../lib/format';
import type { Words } from '../../lib/words/index';

/** The services' own names, the same in every language. */
const SOURCE_NAMES: Readonly<Record<string, string>> = {
  goodreads: 'Goodreads',
  letterboxd: 'Letterboxd',
  imdb: 'IMDb',
  tvtime: 'TV Time',
  showly: 'Showly',
};

/** The service's own name ("TV Time"); its id if the website doesn't know it. */
export function sourceName(source: string): string {
  return SOURCE_NAMES[source] ?? source;
}

/** An import's name: its service and the day it was uploaded, "Goodreads · Dec 25, 2026". */
export function importName({ source, createdAt }: Import, words: Words): string {
  return `${sourceName(source)} · ${formatDate(createdAt.slice(0, 10), words)}`;
}

/** How to get the service's export, a paragraph each (imports.md D3). */
export function sourceHelp(source: string, words: Words): string[] {
  return words.imports.sources[source]?.help ?? [words.imports.otherHelp(sourceName(source))];
}

/** What the service has, from its media types: "Books", "Films and Series". */
export function sourceHas({ mediaTypes }: ImportSource, words: Words): string {
  return new Intl.ListFormat(words.language, { type: 'conjunction' }).format(
    mediaTypes.map((type) => words.mediaTypes[type].many),
  );
}

/**
 * The content type to send the file as (imports.md D4): the browser's, if the source takes it, else
 * the source's usual one. Browsers name a CSV as Excel's on Windows, and some give none.
 */
export function contentTypeFor(file: File, { contentTypes }: ImportSource): string {
  return contentTypes.includes(file.type)
    ? file.type
    : (contentTypes[0] ?? 'application/octet-stream');
}

/** The largest file the source takes, as "5 MB". */
export function formatMaxSize({ maxBytes }: ImportSource, words: Words): string {
  return new Intl.NumberFormat(words.language, { style: 'unit', unit: 'megabyte' }).format(
    Math.floor(maxBytes / (1024 * 1024)),
  );
}

/** What's wrong with uploading this file, before sending it; null if nothing. */
export function uploadProblem(
  file: File | null,
  source: ImportSource,
  words: Words,
): string | null {
  if (!file) return words.imports.chooseFile;
  if (file.size > source.maxBytes) return words.imports.tooLarge(formatMaxSize(source, words));
  return null;
}

/** The `accept` of the file input: the source's content types and their file endings. */
export function acceptFor({ fileType, contentTypes }: ImportSource): string {
  return [`.${fileType}`, ...contentTypes].join(',');
}
