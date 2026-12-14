import { en, type Words } from '../lib/words/index';
import { ApiError } from './client';

interface Messages {
  /** 429: what there was too much of. */
  tooMany: string;
  /** Anything that has no better explanation. */
  other: string;
}

/**
 * What to tell people about an error, in `words` (English when not given: callers in areas not yet
 * in the words' language). Never what the API says: that is for developers.
 */
export function errorMessage(
  error: unknown,
  { tooMany, other }: Messages,
  words: Words = en,
): string {
  if (error instanceof ApiError && error.status === 429) {
    return `${tooMany} ${words.errors.wait}`;
  }
  if (error instanceof ApiError && error.status === null) {
    return words.errors.unreachable;
  }
  return other;
}
