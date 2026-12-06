import type { SearchItem } from '../../api/types';
import { createCache } from '../../lib/cache';

/** So that going back to the results shows them at once, and in the same place. */
export const resultsCache = createCache<SearchItem[]>({ max: 20, maxAgeMs: 5 * 60_000 });
