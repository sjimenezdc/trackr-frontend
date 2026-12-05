import { useId } from 'react';
import type { EntryStatus } from '../../api/types';
import { ENTRY_STATUSES, isEntryStatus, type EntryStatusName } from '../../lib/entryStatus';
import { Skeleton } from '../../ui/Skeleton';
import styles from './ListStatus.module.css';

export type ListStatusState =
  | { state: 'loading' }
  | { state: 'error'; message: string; onRetry: () => void }
  | {
      state: 'ready';
      /** Null if the title is not on the list. */
      status: EntryStatus | null;
      saving: boolean;
      /** Why the last change failed; what is shown is what is saved. */
      error: string | null;
      onChange: (status: EntryStatus | null) => void;
    };

/** Where the title is on the user's list, and a way to change it. */
export function ListStatus(props: ListStatusState) {
  const id = useId();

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

  const { status, saving, error, onChange } = props;
  return (
    <div className={styles.status}>
      <label className={styles.label} htmlFor={id}>
        On my list
      </label>
      <select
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
