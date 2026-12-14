import type { MediaType, Rating, RatingPart } from '../../api/types';
import { ratingNumber } from '../../lib/rating';
import styles from './RatingParts.module.css';
import { PARTS_OF, partName } from './ratingParts';
import { RatingStars } from './RatingStars';

interface Props {
  id: string;
  mediaType: MediaType;
  /** What is shown: the rating being saved while it is, else the saved one. */
  rating: Rating | null;
  busy: boolean;
  onRatePart: (part: RatingPart, value: number) => void;
}

/** A star rating for each part of the kind (D5), once there is an overall one. */
export function RatingParts({ id, mediaType, rating, busy, onRatePart }: Props) {
  return (
    <div id={id} className={styles.parts}>
      {rating === null && <p className={styles.note}>Rate it overall first.</p>}
      {PARTS_OF[mediaType].map((part) => {
        const value = rating?.parts[part] ?? null;
        const name = partName(part);
        return (
          <div key={part} className={styles.part} role="group" aria-label={name}>
            <span className={styles.name} aria-hidden="true">
              {name}
            </span>
            <RatingStars
              value={value}
              part={part}
              busy={busy}
              off={rating === null}
              onRate={(next) => onRatePart(part, next)}
            />
            <span className={styles.value}>
              {value === null ? (
                <>
                  <span aria-hidden="true">–</span>
                  <span className="visually-hidden">Not rated</span>
                </>
              ) : (
                <>
                  {ratingNumber(value)}
                  <span className="visually-hidden"> {value === 2 ? 'star' : 'stars'}</span>
                </>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}
