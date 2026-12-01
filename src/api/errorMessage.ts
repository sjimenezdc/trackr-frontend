import { ApiError } from './client';

interface Messages {
  /** 429: what there was too much of. */
  tooMany: string;
  /** Anything that has no better explanation. */
  other: string;
}

/** What to tell people about an error. Never what the API says: that is for developers. */
export function errorMessage(error: unknown, { tooMany, other }: Messages): string {
  if (error instanceof ApiError && error.status === 429) {
    return `${tooMany} Wait a moment and try again.`;
  }
  if (error instanceof ApiError && error.status === null) {
    return 'Trackr can’t be reached. Check your connection and try again.';
  }
  return other;
}
