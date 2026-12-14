import { useId, useState, type FormEvent } from 'react';
import type { BookProgress, PageSelection } from '../../api/types';
import { formatNumber } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import styles from './ReadingPage.module.css';

/** What a page of a book needs to show and change where the user is in it. */
export interface ReadingProgress extends BookProgress {
  /** A change is being saved: nothing can be changed until it is. */
  saving: boolean;
  /** Why the last change failed. */
  error: string | null;
  onSave: (selection: PageSelection) => void;
}

/**
 * The page the user is on in a book, and their edition's pages behind "Different edition?". Saved
 * with the button or Enter; an empty page forgets it.
 */
export function ReadingPage({ progress }: { progress: ReadingProgress }) {
  const words = useWords();
  const { title } = words;
  const id = useId();
  const { currentPage, pageTotal, pageCount, saving, error, onSave } = progress;
  // What is typed, until it is saved; then what was saved shows again.
  const [page, setPage] = useState(currentPage === null ? '' : String(currentPage));
  const [total, setTotal] = useState(pageTotal === null ? '' : String(pageTotal));
  const [shownFor, setShownFor] = useState({ currentPage, pageTotal });
  if (shownFor.currentPage !== currentPage || shownFor.pageTotal !== pageTotal) {
    setShownFor({ currentPage, pageTotal });
    setPage(currentPage === null ? '' : String(currentPage));
    setTotal(pageTotal === null ? '' : String(pageTotal));
  }

  const of =
    pageTotal !== null
      ? title.ofPages(formatNumber(pageTotal, words))
      : pageCount !== null
        ? title.ofAboutPages(formatNumber(pageCount, words))
        : null;
  const save = (event: FormEvent) => {
    event.preventDefault();
    onSave({ currentPage: toPages(page), pageTotal: toPages(total) });
  };

  return (
    <form className={styles.reading} onSubmit={save} aria-describedby={`${id}-error`}>
      <div className={styles.page}>
        <label className={styles.label} htmlFor={`${id}-page`}>
          {title.page}
        </label>
        <input
          id={`${id}-page`}
          className={styles.input}
          type="number"
          inputMode="numeric"
          min={1}
          max={toPages(total) ?? undefined}
          value={page}
          disabled={saving}
          onChange={(event) => setPage(event.target.value)}
        />
        {of && <span className={styles.of}>{of}</span>}
        <button type="submit" className={styles.save} disabled={saving}>
          {saving ? title.saving : title.save}
        </button>
      </div>
      <details className={styles.edition} open={pageTotal !== null || undefined}>
        <summary className={styles.summary}>{title.otherEdition}</summary>
        {/* Its own row: a details element's content doesn't take part in its layout. */}
        <div className={styles.page}>
          <label className={styles.label} htmlFor={`${id}-total`}>
            {title.editionPages}
          </label>
          <input
            id={`${id}-total`}
            className={styles.input}
            type="number"
            inputMode="numeric"
            min={1}
            value={total}
            disabled={saving}
            onChange={(event) => setTotal(event.target.value)}
          />
        </div>
      </details>
      <p id={`${id}-error`} className={styles.error} role="alert">
        {error}
      </p>
    </form>
  );
}

/** A whole number of pages from 1, or null for an empty or other field. */
function toPages(text: string): number | null {
  const pages = Number(text);
  return text.trim() !== '' && Number.isInteger(pages) && pages >= 1 ? pages : null;
}
