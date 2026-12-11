import { useState } from 'react';
import { chooseCountry, readCountry, saveCountry } from './country';

/**
 * The country chosen in this browser, else the browser's (`watch-providers.md` P6), and how to
 * choose another, which this browser then remembers.
 */
export function useCountry(): [country: string, change: (country: string) => void] {
  const [country, setCountry] = useState(() =>
    chooseCountry(readCountry(localStorage), navigator.languages),
  );
  return [
    country,
    (next) => {
      saveCountry(localStorage, next);
      setCountry(next);
    },
  ];
}
