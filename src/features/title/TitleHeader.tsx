import type { Title } from '../../api/types';
import { formatRuntime } from '../../lib/format';
import { MEDIA_TYPES } from '../../lib/mediaType';
import { Badge } from '../../ui/Badge';
import { PageTitle } from '../../ui/PageTitle';
import { Genres } from './Genres';
import { Score } from './Score';
import styles from './TitleHeader.module.css';

const STATUS = {
  upcoming: 'Upcoming',
  released: 'Released',
  ongoing: 'Ongoing',
  finished: 'Finished',
  cancelled: 'Cancelled',
} as const satisfies Record<NonNullable<Title['status']>, string>;

type Shown = Omit<Title, 'id' | 'synopsis' | 'coverUrl' | 'completeness' | 'externalIds'>;

export function TitleHeader({ title }: { title: Shown }) {
  const { mediaType, name, originalName, year, runtimeMinutes, status, score, genres } = title;
  const facts = [
    year,
    runtimeMinutes && formatRuntime(runtimeMinutes),
    status && STATUS[status],
  ].filter((fact) => fact !== null);

  return (
    <div className={styles.header}>
      <Badge>{MEDIA_TYPES[mediaType].one}</Badge>
      <PageTitle>{name}</PageTitle>
      {originalName !== null && !isSameName(originalName, name) && (
        <p className={styles.originalName}>
          <span className="visually-hidden">Original name: </span>
          {originalName}
        </p>
      )}
      {(facts.length > 0 || score) && (
        <p className={styles.facts}>
          {facts.join(' · ')}
          {facts.length > 0 && score && ' · '}
          {score && <Score score={score} />}
        </p>
      )}
      <Genres genres={genres} />
    </div>
  );
}

function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}
