import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { ListItem } from '../../api/types';
import { ratingNumber, starsWords } from '../../lib/rating';
import type { MarksNotice } from '../../lib/useMarks';
import { useWords } from '../../lib/words/context';
import { Poster } from '../../ui/Poster';
import { Skeleton } from '../../ui/Skeleton';
import styles from './ListItems.module.css';

interface Props {
  items: readonly ListItem[];
  /** Numbers shown, and #1 large (lists.md D6). */
  ranked: boolean;
  /** What the names are in (`Content-Language`), for screen readers; null if unknown. */
  language: string | null;
  /** The title being removed, if any: no other can be removed meanwhile. */
  removing: string | null;
  onRemove: (item: ListItem) => void;
}

/**
 * The titles of the user's own list, in order: covers with numbers when ranked, the first large;
 * each with its note and, from the user's library, its status and stars (lists.md D6, D8, D12).
 */
export function ListItems({ items, ranked, language, removing, onRemove }: Props) {
  const Tag = ranked ? 'ol' : 'ul';
  // The title whose menu is open, if any.
  const [menuFor, setMenuFor] = useState<ListItem | null>(null);
  return (
    <>
      <Tag className={styles.items} data-ranked={ranked || undefined}>
        {items.map((item, index) => (
          <ListItemCard
            key={item.title.id}
            item={item}
            number={ranked ? index + 1 : null}
            language={language}
            onMenu={() => setMenuFor(item)}
          />
        ))}
      </Tag>
      {menuFor && (
        <ItemMenu
          item={menuFor}
          language={language}
          disabled={removing !== null}
          onRemove={() => onRemove(menuFor)}
          onClose={() => setMenuFor(null)}
        />
      )}
    </>
  );
}

function ListItemCard({
  item,
  number,
  language,
  onMenu,
}: {
  item: ListItem;
  number: number | null;
  language: string | null;
  onMenu: () => void;
}) {
  const words = useWords();
  const { lists } = words;
  const { title, entry, note } = item;
  const rating = entry?.rating ?? null;

  return (
    <li className={styles.item}>
      {number !== null && (
        <span className={styles.number} aria-hidden="true">
          {number}
        </span>
      )}
      <Link className={styles.link} to={`/title/${title.id}`}>
        <span className={styles.cover}>
          <Poster
            id={title.id}
            name={title.name}
            coverUrl={title.coverUrl}
            // The "⋯" is always over its top corner, and a number too when ranked.
            badged
          />
          {rating && (
            <span className={styles.rating} aria-hidden="true">
              <span className={styles.star}>★</span> {ratingNumber(rating.value)}
            </span>
          )}
        </span>
        <span className={styles.text}>
          <span className={styles.name} lang={language ?? undefined}>
            {title.name}
          </span>
          {rating && <span className="visually-hidden"> {starsWords(rating.value, words)}</span>}{' '}
          <span className={styles.facts}>
            {[words.mediaTypes[title.mediaType].one, title.year].filter(Boolean).join(' · ')}
          </span>{' '}
          {entry && (
            <span className={styles.status}>
              <span className={styles.dot} data-status={entry.status} aria-hidden="true" />
              {words.entry.statuses[entry.status]}
            </span>
          )}
          {note && <span className={styles.note}>{note}</span>}
        </span>
      </Link>
      <button
        type="button"
        className={styles.more}
        aria-label={lists.moreFor(title.name)}
        aria-haspopup="dialog"
        onClick={onMenu}
      >
        <span aria-hidden="true">⋯</span>
      </button>
    </li>
  );
}

/**
 * What can be done to a title of the list, in a small modal sheet: Tab stays inside, Escape closes
 * it, and so does a choice. Only Remove for now; Move and the note come with Reorder (SL9).
 */
function ItemMenu({
  item,
  language,
  disabled,
  onRemove,
  onClose,
}: {
  item: ListItem;
  language: string | null;
  disabled: boolean;
  onRemove: () => void;
  onClose: () => void;
}) {
  const words = useWords();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();

  useEffect(() => {
    const element = dialog.current;
    // No close() on the way out (see TrailerSheet): removed from the page, it leaves the top layer.
    if (element && !element.open) element.showModal();
  }, []);

  return (
    <dialog ref={dialog} className={styles.menu} aria-labelledby={heading} onClose={onClose}>
      <h2 id={heading} className={styles.menuTitle} lang={language ?? undefined}>
        {item.title.name}
      </h2>
      <button
        type="button"
        className={styles.menuItem}
        data-danger
        disabled={disabled}
        onClick={() => {
          onRemove();
          dialog.current?.close();
        }}
      >
        {words.lists.remove}
      </button>
      <button type="button" className={styles.menuItem} onClick={() => dialog.current?.close()}>
        {words.lists.cancel}
      </button>
    </dialog>
  );
}

/** The titles' places while the list loads. */
export function ListItemsSkeleton() {
  return (
    <ul className={styles.items} data-testid="list-items-skeleton" aria-busy="true">
      {[0, 1, 2, 3].map((index) => (
        <li key={index} className={styles.item}>
          <Skeleton className={styles.coverSkeleton} />
        </li>
      ))}
    </ul>
  );
}

/**
 * What the last removal did, with Undo, until the next one (as the feed's, WCAG 2.2.1). Undo takes
 * the focus once a title is removed, as its card and menu are gone.
 */
export function ListNotice({ notice, onUndo }: { notice: MarksNotice | null; onUndo: () => void }) {
  const { lists } = useWords();
  const undo = useRef<HTMLButtonElement>(null);
  const removed = notice?.kind === 'marked' && !notice.undoing ? notice.label : null;
  useEffect(() => {
    if (removed !== null) undo.current?.focus();
  }, [removed]);
  return (
    <div role="status">
      {notice && (
        <p className={styles.notice}>
          <span>
            {notice.kind === 'failed'
              ? lists.removeFailed
              : notice.kind === 'undoFailed'
                ? lists.undoFailed
                : lists.removed(notice.label)}
          </span>
          {notice.kind !== 'failed' && (
            <button
              ref={undo}
              type="button"
              className={styles.undo}
              aria-disabled={notice.undoing || undefined}
              onClick={onUndo}
            >
              {lists.undo}
            </button>
          )}
        </p>
      )}
    </div>
  );
}
