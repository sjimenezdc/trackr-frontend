import { useEffect, useId, useRef, useState } from 'react';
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
    return <Skeleton className={styles.skeleton} />;
  }
  if (props.state === 'error') {
    return (
      <div className={styles.status} role="alert">
        <p className={styles.message}>{props.message}</p>
        <button type="button" className={styles.retry} onClick={props.onRetry}>
          Try again
        </button>
      </div>
    );
  }

  return <Ready {...props} />;
}

function Ready({
  status,
  mediaType,
  saving,
  error,
  onChange,
}: Extract<ListStatusState, { state: 'ready' }>) {
  const id = useId();
  const select = useRef<HTMLSelectElement>(null);
  // A button that added the title is gone once it is added: the focus goes to the status instead.
  const focusAfterAdding = useRef(false);
  useEffect(() => {
    if (saving) return;
    if (focusAfterAdding.current && status !== null) select.current?.focus();
    focusAfterAdding.current = false;
  }, [status, saving]);

  if (status === null) {
    return (
      <NotOnList
        mediaType={mediaType}
        saving={saving}
        error={error}
        onAdd={(next) => {
          focusAfterAdding.current = true;
          onChange(next);
        }}
      />
    );
  }

  return (
    <div className={styles.status}>
      <label className={styles.label} htmlFor={id}>
        On my list
      </label>
      <select
        ref={select}
        id={id}
        className={styles.select}
        value={status ?? ''}
        disabled={saving}
        aria-describedby={`${id}-saving`}
        onChange={(event) => {
          const next = event.target.value;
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
      <p id={`${id}-saving`} role="status" className={styles.message}>
        {saving ? 'Saving…' : error}
      </p>
    </div>
  );
}

interface NotOnListProps {
  mediaType: MediaType;
  saving: boolean;
  error: string | null;
  onAdd: (status: EntryStatus) => void;
}

/**
 * One tap to add the title. While it saves the buttons only look disabled: a really disabled button
 * would lose the focus.
 */
function NotOnList({ mediaType, saving, error, onAdd }: NotOnListProps) {
  const id = useId();
  const [pressed, setPressed] = useState<EntryStatus | null>(null);
  const { main, finished } = ADD[mediaType];
  const add = (status: EntryStatus) => {
    if (saving) return;
    setPressed(status);
    onAdd(status);
  };
  const label = ({ status, label }: Add) => (saving && pressed === status ? 'Saving…' : label);

  return (
    <section className={`${panel.panel} ${styles.panel}`} aria-labelledby={id}>
      <h2 id={id} className={styles.heading}>
        Not in your library yet
      </h2>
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
          className={styles.finished}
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
