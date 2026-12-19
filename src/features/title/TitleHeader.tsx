import type { DistributiveOmit, TitleDetail } from '../../api/types';
import { formatNames, formatPages, formatRuntime, formatSeries } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import type { Words } from '../../lib/words/index';
import { Badge } from '../../ui/Badge';
import { PageTitle } from '../../ui/PageTitle';
import { Genres } from './Genres';
import { Score } from './Score';
import styles from './TitleHeader.module.css';

/** More would not fit in the line. */
const MAX_CREATORS = 2;

type Shown = DistributiveOmit<
  TitleDetail,
  | 'id'
  | 'synopsis'
  | 'synopsisLanguage'
  | 'synopsisSource'
  | 'coverUrl'
  | 'completeness'
  | 'externalIds'
  | 'seasons'
>;

/**
 * `language`: what the name is in (`Content-Language`), for screen readers; null if unknown.
 * `seriesHref`: where the series line links to, once the series is shown on the page.
 */
export function TitleHeader({
  title,
  language = null,
  seriesHref = null,
}: {
  title: Shown;
  language?: string | null;
  seriesHref?: string | null;
}) {
  const words = useWords();
  const { mediaType, name, originalName, score, genres, credits } = title;
  // Only movies and anime films have a length, and only books pages (their typical count).
  const runtimeMinutes = 'runtimeMinutes' in title ? title.runtimeMinutes : null;
  const pageCount = title.mediaType === 'book' ? title.pageCount : null;
  const series = title.mediaType === 'book' ? title.series : null;
  const facts = [
    whenOf(title, words),
    runtimeMinutes && formatRuntime(runtimeMinutes, words),
    creatorsOf(credits?.creators ?? [], words),
    pageCount && formatPages(pageCount, words),
  ].filter((fact) => fact !== null && fact !== '');

  return (
    <div className={styles.header}>
      {/* The badge is outside the heading, so that the heading is only the name. */}
      <div className={styles.name}>
        <PageTitle lang={language ?? undefined}>{name}</PageTitle>{' '}
        <Badge>{words.mediaTypes[mediaType].one}</Badge>
      </div>
      {originalName !== null && !isSameName(originalName, name) && (
        <p className={styles.originalName}>
          <span className="visually-hidden">{words.title.originalName}</span>
          {originalName}
        </p>
      )}
      {series && (
        <p className={styles.series}>
          {seriesHref ? (
            <a href={seriesHref}>{formatSeries(series, words)}</a>
          ) : (
            formatSeries(series, words)
          )}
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

/**
 * The year, and the status when it says something the year doesn't. The API has no end year, so a
 * finished series shows only its first one.
 */
function whenOf({ year, status }: Pick<Shown, 'year' | 'status'>, { title }: Words): string | null {
  switch (status) {
    case 'ongoing':
      return year === null ? title.ongoing : title.present(String(year));
    case 'upcoming':
      return year === null ? title.upcoming : `${year} · ${title.upcoming}`;
    case 'cancelled':
      return year === null ? title.cancelled : `${year} · ${title.cancelled}`;
    default:
      return year === null ? null : String(year);
  }
}

function creatorsOf(creators: readonly { name: string }[], words: Words): string {
  return formatNames(
    creators.map(({ name }) => name),
    MAX_CREATORS,
    words,
  );
}

function isSameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}
