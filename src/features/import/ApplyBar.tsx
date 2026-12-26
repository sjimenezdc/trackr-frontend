import { useState } from 'react';
import { formatPlural } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import panel from '../../ui/panel.module.css';
import styles from './ApplyBar.module.css';

interface Props {
  /** Titles applying adds or changes (see `applyCounts`). */
  toAdd: number;
  /** Rows to check with nothing chosen, which applying leaves out. */
  toCheck: number;
  /** Rejects if the titles couldn't be added. */
  onApply: () => Promise<void>;
}

/**
 * At the foot of the screen while reviewing (imports.md D12): "Add 1,180 titles", turning into
 * "Adding…", with what is left out.
 */
export function ApplyBar({ toAdd, toCheck, onApply }: Props) {
  const words = useWords();
  const { imports } = words;
  const [applying, setApplying] = useState(false);
  const [failed, setFailed] = useState(false);

  const apply = async () => {
    setApplying(true);
    setFailed(false);
    try {
      await onApply();
    } catch {
      setFailed(true);
      setApplying(false);
    }
  };

  return (
    <div className={`${panel.panel} ${styles.bar}`}>
      {failed ? (
        <p className={styles.error} role="alert">
          {imports.applyFailed}
        </p>
      ) : (
        toCheck > 0 && (
          <p className={styles.note}>{formatPlural(toCheck, imports.leftOutToCheck, words)}</p>
        )
      )}
      <button
        type="button"
        className={`${button.button} ${styles.apply}`}
        disabled={applying || toAdd === 0}
        onClick={() => void apply()}
      >
        {applying ? imports.applying : formatPlural(toAdd, imports.apply, words)}
      </button>
    </div>
  );
}
