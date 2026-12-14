import { useId } from 'react';
import { MEDIA_TYPES, type MediaTypeName } from '../../lib/mediaType';
import { useWords } from '../../lib/words/context';
import styles from '../../ui/chips.module.css';

interface Props {
  /** Null is all of them. */
  value: MediaTypeName | null;
  onChange: (type: MediaTypeName | null) => void;
}

export function TypeFilter({ value, onChange }: Props) {
  const { search, mediaTypes } = useWords();
  const name = useId();
  const types = Object.keys(MEDIA_TYPES) as MediaTypeName[];

  return (
    <fieldset className={styles.filter}>
      <legend className="visually-hidden">{search.type}</legend>
      <div className={styles.chips}>
        {[null, ...types].map((type) => (
          <label key={type ?? 'all'} className={styles.chip}>
            <input
              className={styles.radio}
              type="radio"
              name={name}
              checked={type === value}
              onChange={() => onChange(type)}
            />
            {type === null ? search.all : mediaTypes[type].many}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
