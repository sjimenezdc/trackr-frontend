import { useId } from 'react';
import type { ImportSource } from '../../api/types';
import { sourceHas, sourceName } from './sources';
import { useWords } from '../../lib/words/context';
import styles from './SourcePicker.module.css';

interface Props {
  sources: readonly ImportSource[];
  /** The source picked, or null. */
  value: string | null;
  onChange: (source: string) => void;
}

/** The services to import from, one to pick (imports.md D2): their name and what they have. */
export function SourcePicker({ sources, value, onChange }: Props) {
  const words = useWords();
  const name = useId();

  return (
    <fieldset className={styles.picker}>
      <legend className={styles.legend}>{words.imports.from}</legend>
      <div className={styles.sources}>
        {sources.map((source) => (
          <label key={source.source} className={styles.source}>
            <input
              className={styles.radio}
              type="radio"
              name={name}
              value={source.source}
              checked={source.source === value}
              onChange={() => onChange(source.source)}
            />
            <span className={styles.name}>{sourceName(source.source)}</span>
            <span className={styles.has}>{sourceHas(source, words)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
