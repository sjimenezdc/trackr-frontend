import { Link } from 'react-router';
import type { Adaptations as AdaptationsList, Title, TitlePreview } from '../../api/types';
import { useWords } from '../../lib/words/context';
import { Poster } from '../../ui/Poster';
import row from '../../ui/row.module.css';
import { Section } from '../../ui/Section';
import styles from './Adaptations.module.css';

interface Props {
  adaptations: AdaptationsList;
  /** What the names are in (`Content-Language`), for screen readers; null if unknown. */
  language: string | null;
}

/**
 * The books a film or series is based on, or the films and series based on a book
 * (adaptations.md AD-D11). Nothing when there are none.
 */
export function Adaptations({ adaptations, language }: Props) {
  const { title } = useWords();
  return (
    <>
      <Shelf heading={title.basedOn} titles={adaptations.basedOn} language={language} />
      <Shelf heading={title.adaptations} titles={adaptations.adaptations} language={language} />
    </>
  );
}

function Shelf({
  heading,
  titles,
  language,
}: {
  heading: string;
  titles: readonly Title[];
  language: string | null;
}) {
  if (titles.length === 0) return null;
  return (
    <Section title={heading}>
      <ul className={`${row.row} ${styles.row}`}>
        {titles.map((title) => (
          <li key={title.id}>
            <Card title={title} language={language} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Card({ title, language }: { title: Title; language: string | null }) {
  const { mediaTypes } = useWords();
  const facts = [title.year, mediaTypes[title.mediaType].one].filter((fact) => fact !== null);
  return (
    <Link className={styles.card} to={`/title/${title.id}`} state={{ preview: previewOf(title) }}>
      <span className={styles.cover}>
        <Poster id={title.id} name={title.name} coverUrl={title.coverUrl} />
      </span>
      <span className={styles.name} lang={language ?? undefined}>
        {title.name}
      </span>{' '}
      <span className={styles.facts}>{facts.join(' · ')}</span>
    </Link>
  );
}

function previewOf({ id, mediaType, name, year, coverUrl }: Title): TitlePreview {
  return { id, mediaType, name, year, coverUrl };
}
