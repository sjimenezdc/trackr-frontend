import { useId } from 'react';
import { countryName } from '../lib/country';
import styles from './CountrySelect.module.css';

interface Props {
  country: string;
  /** Codes to offer besides `country`, shown by name. */
  countries: readonly string[];
  onChange: (country: string) => void;
}

/**
 * A country, chosen by name (`watch-providers.md` P6). A native select: it keeps the focus while
 * what it changes loads under it.
 */
export function CountrySelect({ country, countries, onChange }: Props) {
  const id = useId();
  const options = [...new Set([...countries, country])]
    .map((code) => ({ code, name: countryName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  return (
    <>
      <label htmlFor={id} className="visually-hidden">
        Country
      </label>
      <select
        id={id}
        className={styles.select}
        value={country}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map(({ code, name }) => (
          <option key={code} value={code}>
            {name}
          </option>
        ))}
      </select>
    </>
  );
}
