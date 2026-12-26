import { useRef, useState } from 'react';
import { Link } from 'react-router';
import type { ListSummary } from '../../api/types';
import { formatNumber } from '../../lib/format';
import type { Async } from '../../lib/useAsync';
import { useWords } from '../../lib/words/context';
import styles from './AddToList.module.css';
import { AddToListSheet, type AddResult, type CreateResult, type NewItem } from './AddToListSheet';

interface Props {
  /** The title's name, at the top of the sheet. */
  name: string;
  /** What the name is in, for screen readers; null if unknown. */
  language: string | null;
  /** The user's lists, each saying whether it holds the title: loaded once the sheet opens. */
  lists: Async<readonly ListSummary[]>;
  /** The sheet opened: load the lists, again each time, as they may have changed. */
  onOpen: () => void;
  onAdd: (list: ListSummary, item: NewItem) => Promise<AddResult>;
  onCreate: (name: string) => Promise<CreateResult>;
}

/**
 * "Add to list" beside the title's other actions (lists.md D16), the sheet it opens, and once added,
 * "Added to Best of 2025 as #4" with Open list.
 */
export function AddToList({ name, language, lists, onOpen, onAdd, onCreate }: Props) {
  const words = useWords();
  const { add } = words.lists;
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState<{ list: ListSummary; position: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  return (
    <div className={styles.add}>
      <button
        ref={button}
        type="button"
        className={styles.button}
        aria-haspopup="dialog"
        onClick={() => {
          setAdded(null);
          setOpen(true);
          onOpen();
        }}
      >
        <span aria-hidden="true">+</span>
        {add.button}
      </button>
      <p className={styles.added} role="status">
        {added && (
          <>
            <span>
              {added.list.ranked
                ? add.addedAs(added.list.name, formatNumber(added.position, words))
                : add.added(added.list.name)}
            </span>{' '}
            <Link className={styles.open} to={`/lists/${encodeURIComponent(added.list.id)}`}>
              {add.openList}
            </Link>
          </>
        )}
      </p>
      {open && (
        <AddToListSheet
          name={name}
          language={language}
          lists={lists}
          onAdd={async (list, item) => {
            const result = await onAdd(list, item);
            if ('position' in result) setAdded({ list, position: result.position });
            return result;
          }}
          onCreate={onCreate}
          onClose={close}
        />
      )}
    </div>
  );
}
