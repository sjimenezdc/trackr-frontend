import { useState } from 'react';
import type { ImportKeepAllInput } from '../../api/types';
import { useWords } from '../../lib/words/context';
import styles from './KeepForAll.module.css';

export type KeepAll = ImportKeepAllInput['keep'];

/**
 * Above "Already on your list" (imports.md D10): keep yours, or use the file's, in every row at
 * once; once either is used, "Back to the defaults" too.
 */
export function KeepForAll({ onKeepAll }: { onKeepAll: (keep: KeepAll) => Promise<void> }) {
  const { imports } = useWords();
  const [used, setUsed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const keep = async (choice: KeepAll) => {
    setBusy(true);
    setFailed(false);
    try {
      await onKeepAll(choice);
      setUsed(choice !== 'defaults');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.forAll} role="group" aria-label={imports.forAll}>
      <button
        type="button"
        className={styles.button}
        disabled={busy}
        onClick={() => void keep('mine')}
      >
        {imports.keepMine}
      </button>
      <button
        type="button"
        className={styles.button}
        disabled={busy}
        onClick={() => void keep('imported')}
      >
        {imports.useImported}
      </button>
      {used && (
        <button
          type="button"
          className={styles.button}
          disabled={busy}
          onClick={() => void keep('defaults')}
        >
          {imports.defaults}
        </button>
      )}
      {failed && (
        <p className={styles.error} role="alert">
          {imports.keepAllFailed}
        </p>
      )}
    </div>
  );
}
