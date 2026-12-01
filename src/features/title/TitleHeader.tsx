import type { Title } from '../../api/types';
import { MEDIA_TYPES } from '../../lib/mediaType';
import { Badge } from '../../ui/Badge';
import { PageTitle } from '../../ui/PageTitle';
import styles from './TitleHeader.module.css';

const STATUS = {
  upcoming: 'Upcoming',
  released: 'Released',
  ongoing: 'Ongoing',
  finished: 'Finished',
  cancelled: 'Cancelled',
} as const satisfies Record<NonNullable<Title['status']>, string>;

type Shown = Pick<Title, 'mediaType' | 'name' | 'originalName' | 'year' | 'status'>;

export function TitleHeader({ title }: { title: Shown }) {
  const { mediaType, name, originalName, year, status } = title;
  const facts = [year, status && STATUS[status]].filter((fact) => fact !== null);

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
      {facts.length > 0 && <p className={styles.facts}>{facts.join(' · ')}</p>}
    </div>
  );
}

function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}
