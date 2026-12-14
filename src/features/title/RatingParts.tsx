import type { MediaType, Rating, RatingPart } from '../../api/types';
import { ratingNumber, starWord } from '../../lib/rating';
import { useWords } from '../../lib/words/context';
import styles from './RatingParts.module.css';
import { PARTS_OF } from './ratingParts';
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
  const words = useWords();
  const { rating: say } = words;
  return (
    <div id={id} className={styles.parts}>
      {rating === null && <p className={styles.note}>{say.overallFirst}</p>}
      {PARTS_OF[mediaType].map((part) => {
        const value = rating?.parts[part] ?? null;
        const name = say.parts[part];
        return (
          <div key={part} className={styles.part} role="group" aria-label={name}>
            <span className={styles.name} aria-hidden="true">
              {name}
            </span>
            <RatingStars
              value={value}
              part={name.toLowerCase()}
              busy={busy}
              off={rating === null}
              onRate={(next) => onRatePart(part, next)}
            />
            <span className={styles.value}>
              {value === null ? (
                <>
                  <span aria-hidden="true">–</span>
                  <span className="visually-hidden">{say.partNotRated}</span>
                </>
              ) : (
                <>
                  {ratingNumber(value)}
                  <span className="visually-hidden"> {starWord(value, words)}</span>
                </>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}
