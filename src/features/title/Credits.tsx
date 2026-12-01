import type { Credits as CreditsData, MediaType } from '../../api/types';
import panel from '../../ui/panel.module.css';
import { Section } from '../../ui/Section';
import styles from './Credits.module.css';

/** What the people who made it are called: one of them, and several. */
const CREATORS: Record<MediaType, [one: string, many: string]> = {
  movie: ['Director', 'Directors'],
  tv: ['Creator', 'Creators'],
  book: ['Author', 'Authors'],
  anime: ['Creator', 'Creators'],
  manga: ['Author', 'Authors'],
};

interface Props {
  mediaType: MediaType;
  /** Null if they are not known. */
  credits: CreditsData | null;
}

export function Credits({ mediaType, credits }: Props) {
  const { creators = [], cast = [] } = credits ?? {};
  if (creators.length === 0 && cast.length === 0) return null;
  const [one, many] = CREATORS[mediaType];

  return (
    <Section title="Credits">
      <div className={`${panel.panel} ${styles.credits}`}>
        {creators.length > 0 && (
          <div>
            <h3 className={styles.heading}>{creators.length === 1 ? one : many}</h3>
            <p className={styles.creators}>{creators.map(({ name }) => name).join(', ')}</p>
          </div>
        )}
        {cast.length > 0 && (
          <div>
            <h3 className={styles.heading}>Cast</h3>
            <ul className={styles.cast}>
              {/* Someone can be there twice, with two characters. The list never changes. */}
              {cast.map(({ name, character }, index) => (
                <li key={index} className={styles.member}>
                  <span className={styles.name}>{name}</span>
                  {character && (
                    <span className={styles.character}>
                      <span className="visually-hidden">{' as '}</span>
                      {character}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Section>
  );
}
