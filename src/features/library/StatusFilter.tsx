import { useId } from 'react';
import { ENTRY_STATUSES, type EntryStatusName } from '../../lib/entryStatus';
import styles from '../../ui/chips.module.css';

interface Props {
  /** Null is all of them. */
  value: EntryStatusName | null;
  onChange: (status: EntryStatusName | null) => void;
}

export function StatusFilter({ value, onChange }: Props) {
  const name = useId();
  const statuses = Object.keys(ENTRY_STATUSES) as EntryStatusName[];

  return (
    <fieldset className={styles.filter}>
      <legend className="visually-hidden">Status</legend>
      <div className={styles.chips}>
        {[null, ...statuses].map((status) => (
          <label key={status ?? 'all'} className={styles.chip}>
            <input
              className={styles.radio}
              type="radio"
              name={name}
              checked={status === value}
              onChange={() => onChange(status)}
            />
            {status === null ? 'All' : ENTRY_STATUSES[status]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
