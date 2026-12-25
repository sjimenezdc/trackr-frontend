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
  /** What the name is in (`Content-Language`), for screen readers; null if unknown. */
  language?: string | null;
  /** Where the header's series line links to, once the series is shown below; else none. */
  seriesHref?: string | null;
  /** At the end of the header, under the facts: the Trailer button. */
  headerEnd?: ReactNode;
}

export function TitleLayout({
  title,
  children,
  language = null,
  seriesHref = null,
  headerEnd = null,
}: Props) {
  return (
    <article className={styles.layout} data-wide={isWide(title.mediaType) || undefined}>
      <div className={styles.poster}>
        <Poster id={title.id} name={title.name} coverUrl={title.coverUrl} />
      </div>
      <div className={styles.header}>
        <TitleHeader title={title} language={language} seriesHref={seriesHref} />
        {headerEnd}
      </div>
      <div className={styles.body}>{children}</div>
    </article>
  );
}

/** Takes the place of the title while it loads. Without a type, the shape of films and series. */
export function TitleSkeleton({ mediaType = null }: { mediaType?: MediaType | null }) {
  return (
    <div
      className={styles.layout}
      data-wide={isWide(mediaType) || undefined}
      aria-hidden="true"
      data-testid="title-skeleton"
    >
      <div className={styles.poster}>
        <Skeleton className={styles.posterSkeleton} />
      </div>
      <div className={styles.header}>
        <Skeleton className={styles.nameSkeleton} />
        <Skeleton className={styles.factsSkeleton} />
      </div>
      <div className={styles.body}>
        <BodySkeleton />
      </div>
    </div>
  );
}

/** Takes the place of what is under the header. */
export function BodySkeleton() {
  return (
    <div data-testid="body-skeleton">
      <Skeleton className={styles.textSkeleton} />
    </div>
  );
}

/** Until there is a source of books or anime, every title is a film or a series. */
function isWide(mediaType: MediaType | null): boolean {
  return mediaType === null || WIDE.includes(mediaType);
}
