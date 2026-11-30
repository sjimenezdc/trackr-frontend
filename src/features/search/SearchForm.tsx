import { useId, useRef, type FormEvent } from 'react';
import { SearchIcon } from '../../ui/icons/icons';
import { MAX_QUERY_LENGTH, normalizeQuery } from './query';
import styles from './SearchForm.module.css';

interface Props {
  /** Called with a text that is never blank. */
  onSearch: (query: string) => void;
}

export function SearchForm({ onSearch }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const query = normalizeQuery(input.current?.value ?? '');
    if (query === '') {
      input.current?.focus();
      return;
    }
    onSearch(query);
  };

  return (
    <form className={styles.form} role="search" onSubmit={submit}>
      <label className="visually-hidden" htmlFor={id}>
        Search titles
      </label>
      <input
        ref={input}
        id={id}
        className={styles.input}
        type="search"
        name="q"
        placeholder="Search titles…"
        maxLength={MAX_QUERY_LENGTH}
        autoComplete="off"
        enterKeyHint="search"
      />
      <button type="submit" className={styles.submit} aria-label="Search">
        <SearchIcon />
      </button>
    </form>
  );
}
