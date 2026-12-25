import { useEffect, useId, useRef, useState } from 'react';
import { errorMessage } from '../../api/errorMessage';
import { searchTitles } from '../../api/catalog';
import type { ImportRow, SearchItem } from '../../api/types';
import { named } from '../../features/import/ReviewRow';
import { normalizeQuery } from '../../features/search/query';
import { SearchForm } from '../../features/search/SearchForm';
import { useWords } from '../../lib/words/context';
import { Poster } from '../../ui/Poster';
import styles from './FindTitleSheet.module.css';

type Found =
  | { status: 'searching' }
  | { status: 'done'; items: readonly SearchItem[]; language: string | null }
  | { status: 'error'; error: unknown };

/**
 * The website's search over the page, to find a row's title (imports.md D8): it starts with the
 * row's name, in the row's media type when the file says it. Picking a result chooses it; ✕ and
 * Escape close it, and so does a choice once saved.
 */
export function FindTitleSheet({
  row,
  onChoose,
  onClose,
}: {
  row: ImportRow;
  /** Rejects if the choice couldn't be saved: the sheet then stays, and says so. */
  onChoose: (titleId: string) => Promise<void>;
  onClose: () => void;
}) {
  const words = useWords();
  const { imports } = words;
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [text, setText] = useState(row.record.name);
  const [query, setQuery] = useState(normalizeQuery(row.record.name));
  const [found, setFound] = useState<Found>({ status: 'searching' });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const type = row.record.mediaType;

  useEffect(() => {
    const element = dialog.current;
    // No close() on the way out (see TrailerSheet): removed from the page, it leaves the top layer.
    if (element && !element.open) element.showModal();
  }, []);

  useEffect(() => {
    if (query === '') return;
    const controller = new AbortController();
    searchTitles({ q: query, ...(type ? { type } : {}), limit: 20 }, controller.signal).then(
      ({ data, language }) => setFound({ status: 'done', items: data, language }),
      (error: unknown) => {
        if (!controller.signal.aborted) setFound({ status: 'error', error });
      },
    );
    return () => controller.abort();
  }, [query, type]);

  const search = (next: string) => {
    if (next === query) return;
    setFound({ status: 'searching' });
    setQuery(next);
  };

  const pick = async (id: string) => {
    setBusy(true);
    setFailed(false);
    try {
      await onChoose(id);
      dialog.current?.close();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    // A modal <dialog>: Tab stays inside, Escape closes it.
    <dialog ref={dialog} className={styles.sheet} aria-labelledby={heading} onClose={onClose}>
      <div className={styles.bar}>
        <h2 id={heading} className={styles.title}>
          {imports.findTitle(row.record.name)}
        </h2>
        <button
          type="button"
          className={styles.close}
          aria-label={imports.close}
          onClick={() => dialog.current?.close()}
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      <div className={styles.body}>
        <SearchForm text={text} onTextChange={setText} onSearch={search} />
        {failed && (
          <p className={styles.error} role="alert">
            {imports.chooseFailed}
          </p>
        )}
        <div aria-live="polite" aria-busy={found.status === 'searching'}>
          {found.status === 'searching' && <p className={styles.note}>{words.search.searching}</p>}
          {found.status === 'error' && (
            <p className={styles.error}>
              {errorMessage(
                found.error,
                { tooMany: words.search.tooMany, other: words.search.failed },
                words,
              )}
            </p>
          )}
          {found.status === 'done' && found.items.length === 0 && (
            <p className={styles.note}>{words.search.noMatches(query)}</p>
          )}
          {found.status === 'done' && found.items.length > 0 && (
            <ul className={styles.results}>
              {found.items.map((item) => (
                <li key={item.id} className={styles.result}>
                  <span className={styles.poster}>
                    <Poster id={item.id} name={item.name} coverUrl={item.coverUrl} />
                  </span>
                  <span className={styles.text}>
                    <span className={styles.name} lang={found.language ?? undefined}>
                      {item.name}
                    </span>
                    <span className={styles.about}>
                      {[words.mediaTypes[item.mediaType].one, item.year]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <button
                    type="button"
                    className={styles.choose}
                    disabled={busy}
                    aria-label={`${imports.choose}: ${named(item)}`}
                    onClick={() => void pick(item.id)}
                  >
                    {imports.choose}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </dialog>
  );
}
