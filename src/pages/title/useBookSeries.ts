import { getBookSeries } from '../../api/catalog';
import type { MediaType, SeriesBooks } from '../../api/types';
import { useAsync } from '../../lib/useAsync';

/** A book's series, and the language its books' names are in. */
export interface BookSeriesLoad {
  series: SeriesBooks;
  language: string | null;
}

/**
 * The book's series, once loaded. Null while it loads, if it fails, and for anything but a book:
 * the section is extra, so it just isn't there (book-series.md BS-D9).
 */
export function useBookSeries(titleId: string, mediaType: MediaType | null): BookSeriesLoad | null {
  const answer = useAsync(mediaType === 'book' ? titleId : null, (signal) =>
    getBookSeries(titleId, signal),
  );
  if (answer.status !== 'success') return null;
  return { series: answer.data.data, language: answer.data.language };
}
