import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import type { EntryStatus, MediaType } from '../../api/types';
import { ENTRY_STATUSES, isEntryStatus, type EntryStatusName } from '../../lib/entryStatus';
import { formatNumber, formatReading } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import type { Words } from '../../lib/words/index';
import button from '../../ui/button.module.css';
import { Skeleton } from '../../ui/Skeleton';
import styles from './ListStatus.module.css';
import { ReadingPage, type ReadingProgress } from './ReadingPage';

/** How far the user is, for the middle and the end of the bar. Only what a title has. */
export type TrackProgress =
  | {
      kind: 'episodes';
      watchedCount: number;
      airedCount: number;
      /** The episode to mark next, or null if there is none. */
      next: { season: number; episode: number } | null;
      /** A change of episodes is being saved. */
      saving: boolean;
      /** Why the last change of episodes failed. */
      error: string | null;
      /** Marks one episode as watched. */
      onWatched: (season: number, episode: number) => void;
    }
  | { kind: 'pages'; reading: ReadingProgress };

export type ListStatusState =
  | { state: 'loading' }
  | { state: 'error'; message: string; onRetry: () => void }
  | {
      state: 'ready';
      /** Null if the title is not on the list. */
      status: EntryStatus | null;
      /** Decides the words of the buttons that add it. */
      mediaType: MediaType;
      /** False for a series still airing: it can't be completed yet (complete-series.md CS8). */
      canComplete?: boolean;
      saving: boolean;
      /** Why the last change failed; what is shown is what is saved. */
      error: string | null;
      onChange: (status: EntryStatus | null) => void;
      /** Puts back what was just removed. Only while that can be done. */
      onUndo?: () => void;
      /** Episodes or pages, once they have loaded. */
      progress?: TrackProgress;
    };

interface Add {
  status: EntryStatus;
  label: keyof Words['entry'];
}

/** The buttons that add a title, by media type: the first is the main one. A film isn't started. */
const ADD: Record<MediaType, { main: [Add, Add]; finished: boolean }> = {
  movie: {
    main: [
      { status: 'completed', label: 'markWatched' },
      { status: 'planned', label: 'wantToWatch' },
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
    { status: 'in_progress', label: 'startWatching' },
    { status: 'planned', label: 'wantToWatch' },
  ];
}

function reading(): [Add, Add] {
  return [
    { status: 'in_progress', label: 'startReading' },
    { status: 'planned', label: 'wantToRead' },
  ];
}

/**
 * Where the title is on the user's list, in one bar: the status, how far they are, and the next
 * thing to do.
 */
export function ListStatus(props: ListStatusState) {
  const { errors } = useWords();
  if (props.state === 'loading') {
    // As tall as the bar, so that the page doesn't move when it arrives.
    return <Skeleton className={styles.skeleton} />;
  }
  if (props.state === 'error') {
    return (
      <div className={`${styles.bar} ${styles.failed}`}>
        <p className={styles.failedText} role="alert">
          {props.message}
        </p>
        <button type="button" className={styles.ghost} onClick={props.onRetry}>
          {errors.retry}
        </button>
      </div>
    );
  }

  return <Ready {...props} />;
}

type ReadyProps = Extract<ListStatusState, { state: 'ready' }>;

function Ready(props: ReadyProps) {
  const {
    status,
    mediaType,
    canComplete = true,
    saving,
    error,
    onChange,
    onUndo,
    progress,
  } = props;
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
    // It couldn't be removed: the select, disabled while it saved, may have lost the focus.
    if (asked.current === 'remove' && status !== null) select.current?.focus();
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
        canComplete={canComplete}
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
    <OnList
      status={status}
      mediaType={mediaType}
      canComplete={canComplete}
      selectRef={select}
      saving={saving}
      error={error}
      onChange={change}
      progress={progress}
    />
  );
}

interface OnListProps {
  status: EntryStatus;
  mediaType: MediaType;
  canComplete: boolean;
  selectRef: RefObject<HTMLSelectElement | null>;
  saving: boolean;
  error: string | null;
  onChange: (status: EntryStatus | null) => void;
  progress?: TrackProgress;
}

/** The status, which can be changed or removed, how far the user is, and the next thing to do. */
function OnList(props: OnListProps) {
  const { status, mediaType, canComplete, selectRef, saving, error, onChange, progress } = props;
  const words = useWords();
  const { entry } = words;
  const id = useId();
  const [editing, setEditing] = useState(false);
  const editor = useRef<HTMLDivElement>(null);
  const pages = progress?.kind === 'pages' ? progress.reading : undefined;
  useEffect(() => {
    if (editing) editor.current?.querySelector('input')?.focus();
  }, [editing]);
  const message = saving
    ? words.title.saving
    : (error ?? (progress?.kind === 'episodes' ? progress.error : null));

  return (
    <section className={styles.track} aria-labelledby={id}>
      <h2 id={id} className="visually-hidden">
        {entry.inLibrary}
      </h2>
      <div className={styles.bar}>
        <span className={styles.pill} data-status={status}>
          <label className="visually-hidden" htmlFor={`${id}-status`}>
            {entry.status}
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
              onChange(isEntryStatus(next) ? next : null);
            }}
          >
            {(Object.keys(ENTRY_STATUSES) as EntryStatusName[]).map((option) =>
              // Still airing: there, but not to be chosen, saying why. One completed stays so.
              option === 'completed' && !canComplete && status !== 'completed' ? (
                <option key={option} value={option} disabled>
                  {entry.completedOnceEnded}
                </option>
              ) : (
                <option key={option} value={option}>
                  {entry.statuses[option]}
                </option>
              ),
            )}
            <option value="">{entry.remove}</option>
          </select>
        </span>
        <Middle progress={progress} />
        {pages ? (
          <button
            type="button"
            className={`${styles.action} ${styles.round} ${editing ? styles.open : ''}`}
            aria-label={entry.updatePage}
            aria-expanded={editing}
            aria-controls={`${id}-page`}
            onClick={() => setEditing(!editing)}
          >
            <span aria-hidden="true">{editing ? '×' : '+'}</span>
          </button>
        ) : (
          <Next
            status={status}
            mediaType={mediaType}
            saving={saving}
            progress={progress}
            onChange={onChange}
          />
        )}
      </div>
      {pages && editing && (
        <div id={`${id}-page`} ref={editor} className={styles.editor}>
          <ReadingPage progress={pages} />
        </div>
      )}
      <p id={`${id}-saving`} role="status" className={saving ? 'visually-hidden' : styles.message}>
        {message}
      </p>
    </section>
  );
}

/** How far the user is, in a few characters for the eye and in words for screen readers. */
function Middle({ progress }: { progress?: TrackProgress }) {
  const words = useWords();
  const { entry } = words;
  const number = (value: number) => formatNumber(value, words);
  if (progress?.kind === 'episodes') {
    const { watchedCount, airedCount } = progress;
    if (airedCount === 0) return <span className={styles.middle} />;
    return (
      <span className={styles.middle}>
        <span aria-hidden="true">
          {number(watchedCount)} / {number(airedCount)}
        </span>
        <progress
          className={styles.line}
          value={watchedCount}
          max={airedCount}
          aria-hidden="true"
        />
        <span className="visually-hidden">
          {entry.episodesWatched(number(watchedCount), number(airedCount))}
        </span>
      </span>
    );
  }
  if (progress?.kind === 'pages') {
    const { currentPage, pageTotal, pageCount } = progress.reading;
    if (currentPage === null) {
      return <span className={`${styles.middle} ${styles.quiet}`}>{entry.noPageYet}</span>;
    }
    const total = pageTotal ?? pageCount;
    return (
      <span className={styles.middle}>
        <span aria-hidden="true">
          {entry.pageShort(number(currentPage))}
          {pageTotal !== null
            ? ` / ${number(pageTotal)}`
            : pageCount !== null
              ? ` / ~${number(pageCount)}`
              : ''}
        </span>
        {total !== null && (
          <progress
            className={styles.line}
            value={Math.min(currentPage, total)}
            max={total}
            aria-hidden="true"
          />
        )}
        <span className="visually-hidden">
          {formatReading({ currentPage, pageTotal, pageCount }, words)}
        </span>
      </span>
    );
  }
  return <span className={styles.middle} />;
}

interface NextProps {
  status: EntryStatus;
  mediaType: MediaType;
  saving: boolean;
  progress?: TrackProgress;
  onChange: (status: EntryStatus | null) => void;
}

/** The one thing done most often next: mark the next episode, or start or resume it. */
function Next({ status, mediaType, saving, progress, onChange }: NextProps) {
  const { entry } = useWords();
  if (
    progress?.kind === 'episodes' &&
    progress.next &&
    ['in_progress', 'repeating'].includes(status)
  ) {
    const { season, episode } = progress.next;
    const busy = saving || progress.saving;
    return (
      <button
        type="button"
        className={styles.action}
        aria-label={entry.markEpisode(String(season), String(episode))}
        // Only looks disabled while saving: a disabled button would lose the focus.
        aria-disabled={busy || undefined}
        onClick={() => {
          if (!busy) progress.onWatched(season, episode);
        }}
      >
        {progress.saving ? <span className={styles.spinner} aria-hidden="true" /> : '✓'}{' '}
        {entry.nextEpisode(String(season), String(episode))}
      </button>
    );
  }
  // A film isn't started, and a book is moved on by its page.
  if (mediaType === 'movie' || mediaType === 'book') return null;
  if (status !== 'planned' && status !== 'paused') return null;
  return (
    <button
      type="button"
      className={styles.action}
      aria-disabled={saving || undefined}
      onClick={() => {
        if (!saving) onChange('in_progress');
      }}
    >
      {status === 'planned' ? entry.start : entry.resume}
    </button>
  );
}

interface NotOnListProps {
  mediaType: MediaType;
  canComplete: boolean;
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
  const { mediaType, canComplete, removed, headingRef, undoRef, saving, error, onAdd, onUndo } =
    props;
  const words = useWords();
  const { entry } = words;
  const id = useId();
  const [pressed, setPressed] = useState<EntryStatus | 'undo' | null>(null);
  const { main, finished } = ADD[mediaType];
  const add = (status: EntryStatus) => {
    if (saving) return;
    setPressed(status);
    onAdd(status);
  };
  const busy = (status: EntryStatus) => saving && pressed === status;
  const label = ({ status, label }: Add) =>
    busy(status) ? (
      <>
        <span className={styles.spinner} aria-hidden="true" />
        {words.title.saving}
      </>
    ) : (
      (entry[label] as string)
    );

  return (
    <section className={styles.track} aria-labelledby={id}>
      {/* Takes the focus after a removal, when there is no Undo. */}
      {removed ? (
        <div className={styles.removed}>
          <h2 id={id} ref={headingRef} tabIndex={-1} className={styles.removedHeading}>
            {entry.removed}
          </h2>
          {onUndo && (
            <button
              ref={undoRef}
              type="button"
              className={styles.undo}
              aria-disabled={saving || undefined}
              onClick={() => {
                if (saving) return;
                setPressed('undo');
                onUndo();
              }}
            >
              {saving && pressed === 'undo' ? entry.restoring : entry.undo}
            </button>
          )}
        </div>
      ) : (
        <h2 id={id} ref={headingRef} tabIndex={-1} className="visually-hidden">
          {entry.notInLibrary}
        </h2>
      )}
      <div className={styles.bar}>
        {main.map((option, index) => (
          <button
            key={option.status}
            type="button"
            className={index === 0 ? `${button.button} ${styles.main}` : styles.ghost}
            aria-disabled={saving || undefined}
            onClick={() => add(option.status)}
          >
            {label(option)}
          </button>
        ))}
      </div>
      {finished && !canComplete && <p className={styles.hint}>{entry.completeOnceEnded}</p>}
      {finished && canComplete && (
        <button
          type="button"
          className={styles.quiet}
          aria-disabled={saving || undefined}
          onClick={() => add('completed')}
        >
          {busy('completed') ? words.title.saving : entry.alreadyFinished}
        </button>
      )}
      <p role="status" className={saving ? 'visually-hidden' : styles.message}>
        {saving ? words.title.saving : error}
      </p>
    </section>
  );
}
