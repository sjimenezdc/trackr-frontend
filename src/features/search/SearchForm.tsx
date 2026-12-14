import { useId, useRef, type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { useWords } from '../../lib/words/context';
import { CloseIcon, SearchIcon } from '../../ui/icons/icons';
import { MAX_QUERY_LENGTH, normalizeQuery } from './query';
import styles from './SearchForm.module.css';

interface Props {
  /** Called with a text that is never blank. */
  onSearch: (query: string) => void;
  /** The text, if the parent keeps it. Goes with `onTextChange`. */
  text?: string;
  onTextChange?: (text: string) => void;
  /** Shows a button that empties the text, while there is text. Needs `text`. */
  onClear?: () => void;
  /** For the parent to give the text the focus. */
  inputRef?: RefObject<HTMLInputElement | null>;
}

export function SearchForm({ onSearch, text, onTextChange, onClear, inputRef }: Props) {
  const { search } = useWords();
  const id = useId();
  const ownInput = useRef<HTMLInputElement>(null);
  const input = inputRef ?? ownInput;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const query = normalizeQuery(input.current?.value ?? '');
    if (query === '') {
      input.current?.focus();
      return;
    }
    onSearch(query);
  };

  const clear = () => {
    onClear?.();
    input.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // The browser's own Escape would empty the box without telling the page.
    if (event.key === 'Escape' && onClear && text) {
      event.preventDefault();
      clear();
    }
  };

  return (
    <form
      className={styles.form}
      role="search"
      onSubmit={submit}
      data-clearable={onClear ? true : undefined}
    >
      <label className="visually-hidden" htmlFor={id}>
        {search.label}
      </label>
      <input
        ref={input}
        id={id}
        className={styles.input}
        type="search"
        name="q"
        value={text}
        onChange={onTextChange && ((event) => onTextChange(event.target.value))}
        placeholder={search.placeholder}
        maxLength={MAX_QUERY_LENGTH}
        autoComplete="off"
        enterKeyHint="search"
        onKeyDown={onKeyDown}
      />
      {onClear && text && (
        <button type="button" className={styles.clear} aria-label={search.clear} onClick={clear}>
          <CloseIcon />
        </button>
      )}
      <button type="submit" className={styles.submit} aria-label={search.submit}>
        <SearchIcon />
      </button>
    </form>
  );
}
