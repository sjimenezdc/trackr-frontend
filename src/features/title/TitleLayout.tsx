import type { ReactNode } from 'react';
import type { MediaType, TitleDetail } from '../../api/types';
import { Poster } from '../../ui/Poster';
import { Skeleton } from '../../ui/Skeleton';
import { TitleHeader } from './TitleHeader';
import styles from './TitleLayout.module.css';

/** As in design v3: a wide picture across the top. The others keep their poster beside the text. */
const WIDE: readonly MediaType[] = ['movie', 'tv'];

interface Props {
  title: TitleDetail;
  /** The blocks under the header. */
  children: ReactNode;
}

export function TitleLayout({ title, children }: Props) {
  return (
    <article className={styles.layout} data-wide={WIDE.includes(title.mediaType) || undefined}>
      <div className={styles.poster}>
        <Poster id={title.id} name={title.name} coverUrl={title.coverUrl} />
      </div>
      <div className={styles.header}>
        <TitleHeader title={title} />
      </div>
      <div className={styles.body}>{children}</div>
    </article>
  );
}

/** Takes the place of the title while it loads. */
export function TitleSkeleton() {
  return (
    <div className={styles.layout} aria-hidden="true" data-testid="title-skeleton">
      <Skeleton className={`${styles.poster} ${styles.posterSkeleton}`} />
      <div className={styles.header}>
        <Skeleton className={styles.nameSkeleton} />
        <Skeleton className={styles.factsSkeleton} />
      </div>
      <div className={styles.body}>
        <Skeleton className={styles.textSkeleton} />
      </div>
    </div>
  );
}
