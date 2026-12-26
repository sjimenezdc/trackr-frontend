import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { Import } from '../../api/types';
import { formatPlural } from '../../lib/format';
import { importName } from './sources';
import { useWords } from '../../lib/words/context';
import styles from './PastImports.module.css';

interface Props {
  imports: readonly Import[];
  /** Rejects if it couldn't be deleted. */
  onDelete: (importId: string) => Promise<void>;
}

const linkId = (importId: string) => `past-import-${importId}`;

/** The user's imports, newest first, each a link to it and "Delete", asked once (imports.md D13). */
export function PastImports({ imports, onDelete }: Props) {
  return (
    <ul className={styles.list}>
      {imports.map((each, index) => {
        // Where focus goes once it is deleted: the next, else the one before.
        const after = imports[index + 1] ?? imports[index - 1];
        return (
          <PastImport
            key={each.id}
            found={each}
            onDelete={async () => {
              await onDelete(each.id);
              if (after) document.getElementById(linkId(after.id))?.focus();
            }}
          />
        );
      })}
    </ul>
  );
}

function PastImport({ found, onDelete }: { found: Import; onDelete: () => Promise<void> }) {
  const words = useWords();
  const { imports } = words;
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState(false);
  const name = importName(found, words);
  const confirm = useRef<HTMLButtonElement>(null);
  const ask = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);

  // Focus goes to what is asked, as the button that asked is gone; back to it after "Keep it".
  useEffect(() => {
    if (asking) confirm.current?.focus();
    else if (asked.current) ask.current?.focus();
    asked.current = asking;
  }, [asking]);

  const remove = async () => {
    setDeleting(true);
    setFailed(false);
    try {
      await onDelete();
    } catch {
      setFailed(true);
      setDeleting(false);
    }
  };

  return (
    <li className={styles.item}>
      <Link id={linkId(found.id)} className={styles.link} to={`/library/import/${found.id}`}>
        {name}
      </Link>
      <span className={styles.facts}>
        {imports.statuses[found.status]} · {formatPlural(found.rowCount, imports.rows, words)}
      </span>
      {asking ? (
        <div className={styles.ask} role="group" aria-label={imports.deleteOne(name)}>
          <p className={styles.question}>{imports.deleteAsk}</p>
          <button
            type="button"
            className={`${styles.button} ${styles.danger}`}
            disabled={deleting}
            ref={confirm}
            onClick={() => void remove()}
          >
            {imports.delete}
          </button>
          <button
            type="button"
            className={styles.button}
            disabled={deleting}
            onClick={() => setAsking(false)}
          >
            {imports.keepIt}
          </button>
          {failed && (
            <p className={styles.error} role="alert">
              {imports.deleteFailed}
            </p>
          )}
        </div>
      ) : (
        <button
          ref={ask}
          type="button"
          className={styles.button}
          aria-label={imports.deleteOne(name)}
          onClick={() => setAsking(true)}
        >
          {imports.delete}
        </button>
      )}
    </li>
  );
}
