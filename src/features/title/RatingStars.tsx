import { useId } from 'react';
import { afterTap, starFill } from '../../lib/rating';
import { useWords } from '../../lib/words/context';
import styles from './RatingStars.module.css';

interface Props {
  /** 1 to 10, or null when there is none. */
  value: number | null;
  /** Only looks disabled: a disabled button would lose the focus. */
  busy?: boolean;
  /** Can't be pressed, and looks so: a part before the overall rating, or an ending in progress. */
  off?: boolean;
  /** Of a part, named in the words' language and lower case: smaller, and named "Rate writing 4 stars". */
  part?: string;
  onRate: (value: number) => void;
}

const STARS = [1, 2, 3, 4, 5];
const PATH = 'M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z';

/**
 * Five star buttons with halves (ratings.md D11): a star gives that many stars, and the last full
 * star tapped again takes its half.
 */
export function RatingStars({ value, busy = false, off = false, part, onRate }: Props) {
  const words = useWords();
  const id = useId();
  return (
    <span className={styles.stars} data-size={part ? 'small' : undefined}>
      {STARS.map((star) => {
        const fill = starFill(value, star);
        return (
          <button
            key={star}
            type="button"
            className={styles.star}
            data-fill={fill}
            aria-label={(new Intl.PluralRules(words.language).select(star) === 'one'
              ? words.rating.rate.one
              : words.rating.rate.other)(String(star), part ?? '')}
            aria-disabled={busy || off || undefined}
            data-off={off || undefined}
            onClick={() => {
              if (!busy && !off) onRate(afterTap(value, star));
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {fill === 'half' && (
                <defs>
                  <linearGradient id={`${id}-half`}>
                    <stop offset="50%" stopColor="var(--star)" />
                    <stop offset="50%" stopColor="var(--track)" />
                  </linearGradient>
                </defs>
              )}
              <path d={PATH} fill={fill === 'half' ? `url(#${id}-half)` : 'currentColor'} />
            </svg>
          </button>
        );
      })}
    </span>
  );
}
