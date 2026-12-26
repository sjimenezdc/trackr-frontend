import { useEffect, useRef, useState } from 'react';
import { searchTitles } from '../../api/catalog';
import { errorMessage } from '../../api/errorMessage';
import { setListItem } from '../../api/lists';
import type { ListItem, SearchItem } from '../../api/types';
import { normalizeQuery } from '../../features/search/query';
import { SearchForm } from '../../features/search/SearchForm';
import { formatNumber } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import { Poster } from '../../ui/Poster';
import styles from './ListSearchSheet.module.css';

type Found =
  | { status: 'idle' }
  | { status: 'searching' }
  | { status: 'done'; items: readonly SearchItem[]; language: string | null }
  | { status: 'error'; error: unknown };

/** How many results a search shows. */
const RESULTS = 20;

/**
 * "Add" on a list's page (lists.md D17): the website's search over the page, each result with "+"
 * to add it at the end, several in a row; a title already in the list says its place. ✕ and Escape
 * close it. A page's, not a feature's, as it searches and saves itself, like the import's.
 */
export function ListSearchSheet({
  listId,
  listName,
  items,
  onAdded,
  onClose,
}: {
  listId: string;
  listName: string;
  /** The list's titles now, to say where each result already is. */
  items: readonly ListItem[];
  onAdded: (item: ListItem) => void;
  onClose: () => void;
}) {
  const words = useWords();
  const { lists } = words;
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Found>({ status: 'idle' });
  const [adding, setAdding] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ titleId: string; message: string } | null>(null);
  const places = new Map(items.map((item, index) => [item.title.id, index + 1]));

  useEffect(() => {
    const element = dialog.current;
    // No close() on the way out (see TrailerSheet): removed from the page, it leaves the top layer.
    if (element && !element.open) element.showModal();
    input.current?.focus();
  }, []);

  useEffect(() => {
    if (query === '') return;
    const controller = new AbortController();
    searchTitles({ q: query, limit: RESULTS }, controller.signal).then(
      ({ data, language }) => setFound({ status: 'done', items: data, language }),
      (error: unknown) => {
        if (!controller.signal.aborted) setFound({ status: 'error', error });
      },
    );
    return () => controller.abort();
  }, [query]);

  const search = (next: string) => {
    const normalized = normalizeQuery(next);
    if (normalized === query) return;
    setFound({ status: 'searching' });
    setQuery(normalized);
  };

  const add = async (item: SearchItem) => {
    if (adding !== null) return;
    setAdding(item.id);
    setFailed(null);
    try {
      // At the end; a second tap would change nothing (D11).
      onAdded(await setListItem(listId, item.id, {}));
    } catch (error) {
      setFailed({
        titleId: item.id,
        message: errorMessage(error, { tooMany: lists.tooMany, other: lists.add.failed }, words),
      });
    } finally {
      setAdding(null);
    }
  };

  return (
    <dialog
      ref={dialog}
      className={styles.sheet}
      aria-label={lists.add.to(listName)}
      onClose={onClose}
    >
      <div className={styles.bar}>
        <h2 className={styles.title}>{lists.add.to(listName)}</h2>
        <button
          type="button"
          className={styles.close}
          aria-label={lists.add.close}
          onClick={() => dialog.current?.close()}
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      <div className={styles.body}>
        <SearchForm text={text} onTextChange={setText} onSearch={search} inputRef={input} />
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
              {found.items.map((item) => {
                const place = places.get(item.id);
                return (
                  <li key={item.id} className={styles.result}>
                    <span className={styles.poster} aria-hidden="true">
                      <Poster id={item.id} name="" coverUrl={item.coverUrl} />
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
                      {failed?.titleId === item.id && (
                        <span className={styles.error} role="alert">
                          {failed.message}
                        </span>
                      )}
                    </span>
                    {place === undefined ? (
                      <button
                        type="button"
                        className={styles.add}
                        aria-label={lists.manage.addTitle(item.name)}
                        aria-disabled={adding !== null || undefined}
                        onClick={() => void add(item)}
                      >
                        <span aria-hidden="true">+</span>
                      </button>
                    ) : (
                      <span className={styles.place}>
                        {lists.manage.alreadyAt(formatNumber(place, words))}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </dialog>
  );
}
