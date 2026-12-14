import { useId, useState } from 'react';
import type { MediaType, Rating as RatingValue, RatingPart } from '../../api/types';
import { ratingNumber } from '../../lib/rating';
import panel from '../../ui/panel.module.css';
import styles from './Rating.module.css';
import { RatingParts } from './RatingParts';
import { ratedParts } from './ratingParts';
import { RatingStars } from './RatingStars';

interface Props {
  mediaType: MediaType;
  /** What the stars show: the rating being saved while it is, else the saved one. */
  rating: RatingValue | null;
  /** Just completed on this page: asks "How was it?" (D12). */
  prompt?: boolean;
  saving: boolean;
  /** Why the last change failed; the stars show what is saved. */
  error: string | null;
  onRate: (value: number) => void;
  /** Saves the whole rating with this part changed (ratings.md D3). */
  onRatePart: (part: RatingPart, value: number) => void;
  onClear: () => void;
}

const MORE = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </svg>
);

const CLOSE = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
    <path strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
  </svg>
);

/**
 * The user's rating of a finished title on their list, in five stars with halves, under the
 * tracking bar (rating-when-finished.md).
 * Closed, it is one line: the stars, the rating ("4,5") and ⋯, which opens the parts and Clear
 * (compact-rating.md).
 */
export function Rating({
  mediaType,
  rating,
  prompt = false,
  saving,
  error,
  onRate,
  onRatePart,
  onClear,
}: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const value = rating?.value ?? null;
  const parts = rating?.parts ?? {};
  const label = prompt ? 'How was it?' : 'Your rating';
  const toggleName = open
    ? 'Close the parts'
    : ratedParts(mediaType, parts).length > 0
      ? 'Edit the parts'
      : 'Rate the parts';
  return (
    <section
      className={`${panel.panel} ${styles.rating}`}
      data-prompt={prompt || undefined}
      aria-labelledby={id}
    >
      {/* The heading is for screen readers; the question stays visible until rated (D12). */}
      <h2 id={id} className={prompt ? styles.label : 'visually-hidden'}>
        {label}
      </h2>
      <div className={styles.row}>
        <RatingStars value={value} busy={saving} onRate={onRate} />
        <span className={styles.value}>
          {value === null ? (
            <span className={styles.caption}>not rated</span>
          ) : (
            <span className={styles.number}>
              {ratingNumber(value)}
              <span className="visually-hidden"> {value === 2 ? 'star' : 'stars'}</span>
            </span>
          )}
        </span>
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          aria-controls={`${id}-parts`}
          aria-label={toggleName}
          onClick={() => setOpen(!open)}
        >
          {open ? CLOSE : MORE}
        </button>
      </div>
      {open && (
        <div className={styles.more}>
          <RatingParts
            id={`${id}-parts`}
            mediaType={mediaType}
            rating={rating}
            busy={saving}
            onRatePart={onRatePart}
          />
          {value !== null && (
            <div className={styles.foot}>
              <button
                type="button"
                className={styles.clear}
                aria-disabled={saving || undefined}
                aria-label="Clear your rating"
                onClick={() => {
                  if (!saving) onClear();
                }}
              >
                Clear
              </button>
            </div>
          )}
        </div>
      )}
      <p role="status" className={saving ? styles.saving : styles.message}>
        {saving ? 'Saving…' : error}
      </p>
    </section>
  );
}
