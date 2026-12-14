import { useId } from 'react';
import { countryName } from '../lib/country';
import styles from './CountrySelect.module.css';
import { useWords } from '../lib/words/context';

interface Props {
  country: string;
  /** Codes to offer besides `country`, shown by name. */
  countries: readonly string[];
  onChange: (country: string) => void;
  /** Drawn as a small chip with the code ("US"), as the watch bar's (`watch-bar.md` D4). */
  compact?: boolean;
  /** What it changes is loading: a compact chip turns its chevron into a spinner. */
  busy?: boolean;
}

/**
 * A country, chosen by name (`watch-providers.md` P6). A native select: it keeps the focus while
 * what it changes loads under it.
 */
export function CountrySelect({
  country,
  countries,
  onChange,
  compact = false,
  busy = false,
}: Props) {
  const { language, watch } = useWords();
  const id = useId();
  const options = [...new Set([...countries, country])]
    .map((code) => ({ code, name: countryName(code, language) }))
    .sort((a, b) => a.name.localeCompare(b.name, language));
  const select = (
    <select
      id={id}
      className={compact ? styles.over : styles.select}
      value={country}
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map(({ code, name }) => (
        <option key={code} value={code}>
          {name}
        </option>
      ))}
    </select>
  );
  const label = (
    <label htmlFor={id} className="visually-hidden">
      {watch.country}
    </label>
  );
  if (!compact) {
    return (
      <>
        {label}
        {select}
      </>
    );
  }
  // The native select lies over the chip, transparent: the chip is only what it looks like.
  return (
    <span className={styles.chip}>
      {label}
      <span aria-hidden="true">{country}</span>
      <span className={busy ? styles.spinner : styles.chevron} aria-hidden="true" />
      {select}
    </span>
  );
}
