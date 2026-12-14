import { useState } from 'react';
import styles from './Poster.module.css';

const GRADIENTS = 9;

interface Props {
  /** Picks the colours when there is no cover, so a title always has the same ones. */
  id: string;
  name: string;
  coverUrl: string | null;
  /** Something is shown over its top-left corner (a rating): without a cover, the name starts below it. */
  badged?: boolean;
}

/**
 * A title's cover, or its name on a gradient if there is none or it can't be loaded. Decorative:
 * the name must also be written beside it.
 */
export function Poster({ id, name, coverUrl, badged = false }: Props) {
  // Remembers which cover failed, so a new one gets its chance.
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);

  if (coverUrl === null || coverUrl === brokenUrl) {
    return (
      <div
        className={styles.poster}
        data-gradient={gradientOf(id)}
        data-badged={badged || undefined}
        aria-hidden="true"
        data-testid="poster-fallback"
      >
        <span className={styles.name}>{name}</span>
      </div>
    );
  }
  return (
    <img
      className={styles.poster}
      src={coverUrl}
      alt=""
      width={500}
      height={750}
      loading="lazy"
      decoding="async"
      onError={() => setBrokenUrl(coverUrl)}
    />
  );
}

function gradientOf(id: string): number {
  let hash = 0;
  for (const char of id) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  }
  return hash % GRADIENTS;
}
