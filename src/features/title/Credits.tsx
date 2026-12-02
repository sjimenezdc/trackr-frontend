import type { Credits as CreditsData } from '../../api/types';
import panel from '../../ui/panel.module.css';
import { Section } from '../../ui/Section';
import styles from './Credits.module.css';

/** Who appears in it. Who made it is in the header. */
export function Credits({ credits }: { credits: CreditsData | null }) {
  const cast = credits?.cast ?? [];
  if (cast.length === 0) return null;

  return (
    <Section title="Cast">
      <ul className={`${panel.panel} ${styles.cast}`}>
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
    </Section>
  );
}
