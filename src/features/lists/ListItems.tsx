import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import type { ListItem, SharedListItem } from '../../api/types';
import { formatNumber } from '../../lib/format';
import { characterCount, MAX_LIST_NOTE } from '../../lib/listLimits';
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
  /** Saves a title's note (null for none); resolves to whether it was saved. */
  onSaveNote: (item: ListItem, note: string | null) => Promise<boolean>;
  /** Moving instead of opening: Move up, Move down and Move to #… on each title (lists.md D18). */
  reordering?: boolean;
  /** The title whose move is saving, if any: the others wait. */
  moving?: string | null;
  /** Moves a title to a place, 1 to the number of titles. */
  onMove?: (item: ListItem, to: number) => void;
}

/**
 * The titles of the user's own list, in order: covers with numbers when ranked, the first large;
 * each with its note and, from the user's library, its status and stars (lists.md D6, D8, D12).
 */
export function ListItems({
  items,
  ranked,
  language,
  removing,
  onRemove,
  onSaveNote,
  reordering = false,
  moving = null,
  onMove = () => {},
}: Props) {
  const Tag = ranked ? 'ol' : 'ul';
  // The title whose menu is open, and the one whose note is being written, if any.
  const [menuFor, setMenuFor] = useState<ListItem | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);

  if (reordering) {
    return <ReorderList items={items} language={language} moving={moving} onMove={onMove} />;
  }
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
            editing={noteFor === item.title.id}
            onSaveNote={(note) => onSaveNote(item, note)}
            onDoneNote={() => setNoteFor(null)}
          />
        ))}
      </Tag>
      {menuFor && (
        <ItemMenu
          item={menuFor}
          language={language}
          disabled={removing !== null}
          onRemove={() => onRemove(menuFor)}
          onNote={() => setNoteFor(menuFor.title.id)}
          onClose={() => setMenuFor(null)}
        />
      )}
    </>
  );
}

/**
 * The titles of a list read by its link (lists.md SL10, D5): as on the owner's page, with their
 * notes, but nothing from the owner's library and nothing to change.
 */
export function SharedListItems({
  items,
  ranked,
  language,
}: {
  items: readonly SharedListItem[];
  ranked: boolean;
  language: string | null;
}) {
  const Tag = ranked ? 'ol' : 'ul';
  return (
    <Tag className={styles.items} data-ranked={ranked || undefined}>
      {items.map((item, index) => (
        <ListItemCard
          key={item.title.id}
          item={item}
          number={ranked ? index + 1 : null}
          language={language}
        />
      ))}
    </Tag>
  );
}

function ListItemCard({
  item,
  number,
  language,
  onMenu,
  editing = false,
  onSaveNote = async () => false,
  onDoneNote = () => {},
}: {
  /** A shared list's has no status or rating: those are the owner's (D5). */
  item: ListItem | SharedListItem;
  number: number | null;
  language: string | null;
  /** The "⋯" with what can be done to it; none on a list read by its link. */
  onMenu?: () => void;
  /** Its note being written, in place of the note shown. */
  editing?: boolean;
  onSaveNote?: (note: string | null) => Promise<boolean>;
  onDoneNote?: () => void;
}) {
  const words = useWords();
  const { lists } = words;
  const { title, note } = item;
  const entry = 'entry' in item ? item.entry : null;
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
            // The "⋯" is over its top corner, and a number too when ranked.
            badged={onMenu !== undefined || number !== null}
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
          {note && !editing && <span className={styles.note}>{note}</span>}
        </span>
      </Link>
      {editing && (
        <NoteEditor name={title.name} note={note} onSave={onSaveNote} onDone={onDoneNote} />
      )}
      {onMenu && (
        <button
          type="button"
          className={styles.more}
          aria-label={lists.moreFor(title.name)}
          aria-haspopup="dialog"
          onClick={onMenu}
        >
          <span aria-hidden="true">⋯</span>
        </button>
      )}
    </li>
  );
}

/**
 * What can be done to a title of the list, in a small modal sheet: Tab stays inside, Escape closes
 * it, and so does a choice: the note, written in place on the card, or Remove. Moving is Reorder's.
 */
function ItemMenu({
  item,
  language,
  disabled,
  onRemove,
  onNote,
  onClose,
}: {
  item: ListItem;
  language: string | null;
  disabled: boolean;
  onRemove: () => void;
  onNote: () => void;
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
        onClick={() => {
          onNote();
          dialog.current?.close();
        }}
      >
        {item.note ? words.lists.manage.editNote : words.lists.manage.addNote}
      </button>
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

/**
 * A title's note, written in place under its cover (lists.md D8): plain text, up to 500 characters,
 * shown with the list. Escape or Cancel leave it as it was.
 */
function NoteEditor({
  name,
  note,
  onSave,
  onDone,
}: {
  name: string;
  note: string | null;
  onSave: (note: string | null) => Promise<boolean>;
  onDone: () => void;
}) {
  const words = useWords();
  const { manage, form } = words.lists;
  const id = useId();
  const [text, setText] = useState(note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const count = characterCount(text);
  const near = count >= MAX_LIST_NOTE * 0.8;
  const over = count > MAX_LIST_NOTE;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (over) return setError(form.tooLong(formatNumber(MAX_LIST_NOTE, words)));
    setBusy(true);
    setError(null);
    if (await onSave(text.trim() || null)) return onDone();
    setBusy(false);
    setError(manage.noteFailed);
  };
  const described = [`${id}-hint`, near && `${id}-count`, error && `${id}-error`]
    .filter(Boolean)
    .join(' ');
  return (
    <form className={styles.noteForm} onSubmit={(event) => void save(event)} noValidate>
      <label className="visually-hidden" htmlFor={`${id}-note`}>
        {manage.noteFor(name)}
      </label>
      <textarea
        id={`${id}-note`}
        className={styles.noteInput}
        rows={3}
        value={text}
        // eslint-disable-next-line jsx-a11y/no-autofocus -- opened from the menu to write it.
        autoFocus
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onDone();
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={described}
      />
      <span className={styles.noteFacts}>
        <span id={`${id}-hint`}>{manage.noteHint}</span>
        {near && (
          <span id={`${id}-count`} data-over={over || undefined}>
            {over
              ? form.charactersOver(formatNumber(count - MAX_LIST_NOTE, words))
              : form.charactersLeft(formatNumber(MAX_LIST_NOTE - count, words))}
          </span>
        )}
      </span>
      {error && (
        <span id={`${id}-error`} className={styles.noteError} role="alert">
          {error}
        </span>
      )}
      <span className={styles.noteActions}>
        <button type="submit" className={styles.noteSave} aria-disabled={busy || undefined}>
          {busy ? form.saving : form.save}
        </button>
        <button type="button" className={styles.noteCancel} onClick={onDone}>
          {words.lists.cancel}
        </button>
      </span>
    </form>
  );
}

/**
 * Reorder (lists.md D18): one row a title, with Move up, Move down and Move to #… — no dragging,
 * so that keyboards and screen readers can do it all. A move waits for the last to save; the
 * focus stays on what was pressed as the row moves.
 */
/** Up to this many titles, every Move to has every place from the start (see ReorderList). */
const ALL_PLACES_UP_TO = 100;

function ReorderList({
  items,
  language,
  moving,
  onMove,
}: {
  items: readonly ListItem[];
  language: string | null;
  moving: string | null;
  onMove: (item: ListItem, to: number) => void;
}) {
  const words = useWords();
  const { manage } = words.lists;
  const list = useRef<HTMLOListElement>(null);
  // What had the focus when a row moved: given back once it is in its new place.
  const focus = useRef<{ titleId: string; control: string } | null>(null);
  const order = items.map((item) => item.title.id).join(' ');
  // A long list's Move to has every place only once pressed or reached, before it opens; until then
  // its own. 500 titles would be 250,000 places, seconds to draw. Up to 100, each has them all.
  const [choosing, setChoosing] = useState<string | null>(null);
  const allPlaces = items.length <= ALL_PLACES_UP_TO;

  useEffect(() => {
    const target = focus.current;
    if (!target) return;
    focus.current = null;
    list.current
      ?.querySelector<HTMLElement>(
        `[data-title="${CSS.escape(target.titleId)}"][data-control="${target.control}"]`,
      )
      ?.focus();
  }, [order]);

  const move = (item: ListItem, to: number, control: string) => {
    // Waiting, or nowhere to go: aria-disabled keeps the button in reach, so it does nothing.
    if (moving !== null || to < 1 || to > items.length) return;
    focus.current = { titleId: item.title.id, control };
    onMove(item, to);
  };

  return (
    <ol ref={list} className={styles.reorder} aria-busy={moving !== null || undefined}>
      {items.map((item, index) => {
        const place = index + 1;
        const { title } = item;
        const busy = moving !== null;
        return (
          <li key={title.id} className={styles.row} data-moving={moving === title.id || undefined}>
            <span className={styles.rowNumber} aria-hidden="true">
              {formatNumber(place, words)}
            </span>
            <span className={styles.rowThumb} aria-hidden="true">
              <Poster id={title.id} name="" coverUrl={title.coverUrl} />
            </span>
            <span className={styles.rowName} lang={language ?? undefined}>
              {title.name}
            </span>
            <span className={styles.rowControls}>
              <button
                type="button"
                className={styles.moveButton}
                aria-label={manage.moveUp(title.name)}
                aria-disabled={busy || place === 1 || undefined}
                data-title={title.id}
                data-control="up"
                onClick={() => move(item, place - 1, 'up')}
              >
                <span aria-hidden="true">↑</span>
              </button>
              <button
                type="button"
                className={styles.moveButton}
                aria-label={manage.moveDown(title.name)}
                aria-disabled={busy || place === items.length || undefined}
                data-title={title.id}
                data-control="down"
                onClick={() => move(item, place + 1, 'down')}
              >
                <span aria-hidden="true">↓</span>
              </button>
              <select
                className={styles.moveTo}
                aria-label={manage.moveTo(title.name)}
                aria-disabled={busy || undefined}
                data-title={title.id}
                data-control="to"
                value={place}
                onPointerDown={() => setChoosing(title.id)}
                onFocus={() => setChoosing(title.id)}
                onChange={(event) => move(item, Number(event.target.value), 'to')}
              >
                {(allPlaces || choosing === title.id
                  ? items.map((_, other) => other + 1)
                  : [place]
                ).map((to) => (
                  <option key={to} value={to}>
                    {`#${formatNumber(to, words)}`}
                  </option>
                ))}
              </select>
            </span>
          </li>
        );
      })}
    </ol>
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
