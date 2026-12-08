import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import type { EntryStatus, MediaType } from '../../api/types';
import { ENTRY_STATUSES, isEntryStatus, type EntryStatusName } from '../../lib/entryStatus';
import button from '../../ui/button.module.css';
import panel from '../../ui/panel.module.css';
import { Skeleton } from '../../ui/Skeleton';
import styles from './ListStatus.module.css';

export type ListStatusState =
  | { state: 'loading' }
  | { state: 'error'; message: string; onRetry: () => void }
  | {
      state: 'ready';
      /** Null if the title is not on the list. */
      status: EntryStatus | null;
      /** Decides the words of the buttons that add it. */
      mediaType: MediaType;
      saving: boolean;
      /** Why the last change failed; what is shown is what is saved. */
      error: string | null;
      onChange: (status: EntryStatus | null) => void;
      /** Puts back what was just removed. Only while that can be done. */
      onUndo?: () => void;
    };

interface Add {
  status: EntryStatus;
  label: string;
}

/** The buttons that add a title, by media type: the first is the main one. A film isn't started. */
const ADD: Record<MediaType, { main: [Add, Add]; finished: boolean }> = {
  movie: {
    main: [
      { status: 'completed', label: 'Mark as watched' },
      { status: 'planned', label: 'Want to watch' },
    ],
    finished: false,
  },
  tv: { main: watching(), finished: true },
  anime: { main: watching(), finished: true },
  book: { main: reading(), finished: true },
  manga: { main: reading(), finished: true },
};

function watching(): [Add, Add] {
  return [
    { status: 'in_progress', label: 'Start watching' },
    { status: 'planned', label: 'Want to watch' },
  ];
}

function reading(): [Add, Add] {
  return [
    { status: 'in_progress', label: 'Start reading' },
    { status: 'planned', label: 'Want to read' },
  ];
}

/** Where the title is on the user's list, and a way to change it. */
export function ListStatus(props: ListStatusState) {
  if (props.state === 'loading') {
    // About as tall as the panel, so that the page doesn't move when it arrives.
    return <Skeleton className={styles.skeleton} />;
  }
  if (props.state === 'error') {
    return (
      <div className={`${styles.status} ${styles.failed}`} role="alert">
        <p className={styles.message}>{props.message}</p>
        <button type="button" className={styles.retry} onClick={props.onRetry}>
          Try again
        </button>
      </div>
    );
  }

  return <Ready {...props} />;
}

type ReadyProps = Extract<ListStatusState, { state: 'ready' }>;

function Ready({ status, mediaType, saving, error, onChange, onUndo }: ReadyProps) {
  // What was asked last: once it is saved, the control that asked may be gone, so the focus moves.
  const asked = useRef<'add' | 'remove' | null>(null);
  const select = useRef<HTMLSelectElement>(null);
  const removedHeading = useRef<HTMLHeadingElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  // Off the list after being on it while shown: it was removed here. It only counts off the list.
  const [shown, setShown] = useState({ status, removed: false });
  if (shown.status !== status) setShown({ status, removed: status === null });
  useEffect(() => {
    if (saving) return;
    if (asked.current === 'add' && status !== null) select.current?.focus();
    if (asked.current === 'remove' && status === null) {
      (undoButton.current ?? removedHeading.current)?.focus();
    }
    asked.current = null;
  }, [status, saving]);

  const change = (next: EntryStatus | null) => {
    asked.current = next === null ? 'remove' : 'add';
    onChange(next);
  };

  if (status === null) {
    return (
      <NotOnList
        mediaType={mediaType}
        removed={shown.removed}
        headingRef={removedHeading}
        undoRef={undoButton}
        saving={saving}
        error={error}
        onAdd={change}
        onUndo={
          onUndo &&
          (() => {
            asked.current = 'add';
            onUndo();
          })
        }
      />
    );
  }
  return (
    <OnList status={status} selectRef={select} saving={saving} error={error} onChange={change} />
  );
}

interface OnListProps {
  status: EntryStatus;
  selectRef: RefObject<HTMLSelectElement | null>;
  saving: boolean;
  error: string | null;
  onChange: (status: EntryStatus | null) => void;
}

/** Its status, which can be changed, and a way to take it off the list. */
function OnList({ status, selectRef, saving, error, onChange }: OnListProps) {
  const id = useId();
  // Which control asked for the change being saved.
  const [stopping, setStopping] = useState(false);

  return (
    <section className={`${panel.panel} ${styles.panel}`} aria-labelledby={id}>
      <h2 id={id} className={styles.heading}>
        In your library
      </h2>
      <div className={styles.status}>
        <label className={styles.label} htmlFor={`${id}-status`}>
          Status
        </label>
        <select
          ref={selectRef}
          id={`${id}-status`}
          className={styles.select}
          value={status}
          disabled={saving}
          aria-describedby={`${id}-saving`}
          onChange={(event) => {
            const next = event.target.value;
            setStopping(false);
            onChange(isEntryStatus(next) ? next : null);
          }}
        >
          <option value="">Not on my list</option>
          {(Object.keys(ENTRY_STATUSES) as EntryStatusName[]).map((option) => (
            <option key={option} value={option}>
              {ENTRY_STATUSES[option]}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        className={styles.quiet}
        // Only looks disabled while saving: a disabled button would lose the focus.
        aria-disabled={saving || undefined}
        onClick={() => {
          if (saving) return;
          setStopping(true);
          onChange(null);
        }}
      >
        {saving && stopping ? 'Removing…' : 'Stop tracking'}
      </button>
      <p id={`${id}-saving`} role="status" className={styles.message}>
        {saving ? 'Saving…' : error}
      </p>
    </section>
  );
}

interface NotOnListProps {
  mediaType: MediaType;
  /** It was on the list a moment ago, and was taken off it here. */
  removed: boolean;
  headingRef: RefObject<HTMLHeadingElement | null>;
  undoRef: RefObject<HTMLButtonElement | null>;
  saving: boolean;
  error: string | null;
  onAdd: (status: EntryStatus) => void;
  onUndo?: () => void;
}

/**
 * One tap to add the title. While it saves the buttons only look disabled: a really disabled button
 * would lose the focus.
 */
function NotOnList(props: NotOnListProps) {
  const { mediaType, removed, headingRef, undoRef, saving, error, onAdd, onUndo } = props;
  const id = useId();
  const [pressed, setPressed] = useState<EntryStatus | 'undo' | null>(null);
  const { main, finished } = ADD[mediaType];
  const add = (status: EntryStatus) => {
    if (saving) return;
    setPressed(status);
    onAdd(status);
  };
  const label = ({ status, label }: Add) => (saving && pressed === status ? 'Saving…' : label);

  return (
    <section className={`${panel.panel} ${styles.panel}`} aria-labelledby={id}>
      {/* Takes the focus after "Stop tracking", whose button is gone. */}
      <h2 id={id} ref={headingRef} tabIndex={-1} className={styles.heading}>
        {removed ? 'Removed from your library' : 'Not in your library yet'}
      </h2>
      {removed && onUndo && (
        <p className={styles.undo}>
          It is no longer tracked.{' '}
          <button
            ref={undoRef}
            type="button"
            className={styles.undoButton}
            aria-disabled={saving || undefined}
            onClick={() => {
              if (saving) return;
              setPressed('undo');
              onUndo();
            }}
          >
            {saving && pressed === 'undo' ? 'Restoring…' : 'Undo'}
          </button>
        </p>
      )}
      <div className={styles.actions}>
        {main.map((option, index) => (
          <button
            key={option.status}
            type="button"
            className={`${index === 0 ? button.button : styles.ghost} ${styles.action}`}
            aria-disabled={saving || undefined}
            onClick={() => add(option.status)}
          >
            {label(option)}
          </button>
        ))}
      </div>
      {finished && (
        <button
          type="button"
          className={styles.quiet}
          aria-disabled={saving || undefined}
          onClick={() => add('completed')}
        >
          {saving && pressed === 'completed' ? 'Saving…' : 'Already finished? Mark as finished'}
        </button>
      )}
      <p role="status" className={styles.message}>
        {saving ? 'Saving…' : error}
      </p>
    </section>
  );
}
