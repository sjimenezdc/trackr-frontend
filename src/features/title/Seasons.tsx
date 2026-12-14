import type { Episode, Season } from '../../api/types';
import { formatDate, formatPlural, formatRuntime } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import type { Words } from '../../lib/words/index';
import panel from '../../ui/panel.module.css';
import { Section } from '../../ui/Section';
import styles from './Seasons.module.css';

/** What the signed-in user has watched, and how to change it. */
export interface SeasonsProgress {
  /** Watched episodes, as '1x3'. */
  watched: ReadonlySet<string>;
  /** 'YYYY-MM-DD' in UTC: episodes that air later can't be part of "Mark season". */
  today: string;
  /** A change is being saved: nothing can be changed until it is. */
  saving: boolean;
  /** Why the last change failed. */
  error: string | null;
  onEpisode: (season: number, episode: number, watched: boolean) => void;
  onSeason: (season: number, watched: boolean) => void;
}

interface Props {
  seasons: readonly Season[];
  /** Without it, there is nothing to check or change. */
  progress?: SeasonsProgress;
  /** What the names from the API are in (`Content-Language`), for screen readers. */
  language?: string | null;
}

export function Seasons({ seasons, progress, language = null }: Props) {
  const words = useWords();
  if (seasons.length === 0) return null;
  return (
    <Section title={words.title.seasons}>
      {progress && (
        <p role="status" className={styles.message}>
          {progress.saving ? words.title.saving : progress.error}
        </p>
      )}
      <ul className={styles.seasons}>
        {seasons.map((season) => (
          <li key={season.number}>
            <details className={`${panel.panel} ${styles.season}`}>
              <summary className={styles.summary}>
                {/* "Season 1" is the website's own, in the page's language. */}
                <h3
                  className={styles.name}
                  lang={season.name !== null ? (language ?? undefined) : undefined}
                >
                  {nameOf(season, words)}
                </h3>
                <span className={styles.facts}>{factsOf(season, words, progress)}</span>
              </summary>
              {progress && <SeasonButton season={season} progress={progress} />}
              <Episodes season={season} progress={progress} language={language} />
            </details>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function SeasonButton({ season, progress }: { season: Season; progress: SeasonsProgress }) {
  const words = useWords();
  const aired = (season.episodes ?? []).filter(({ airDate }) => hasAired(airDate, progress.today));
  if (aired.length === 0) return null;
  const allWatched = aired.every(({ number }) =>
    progress.watched.has(`${season.number}x${number}`),
  );
  const name = nameOf(season, words);
  return (
    <div className={styles.seasonActions}>
      <button
        type="button"
        className={styles.seasonButton}
        disabled={progress.saving}
        onClick={() => progress.onSeason(season.number, !allWatched)}
      >
        {allWatched ? words.title.unmarkSeason(name) : words.title.markSeason(name)}
      </button>
    </div>
  );
}

function Episodes({
  season,
  progress,
  language,
}: {
  season: Season;
  progress?: SeasonsProgress;
  language: string | null;
}) {
  const words = useWords();
  const { episodes } = season;
  if (episodes === null) {
    return <p className={styles.note}>{words.title.episodesNotYet}</p>;
  }
  if (episodes.length === 0) {
    return <p className={styles.note}>{words.title.noEpisodes}</p>;
  }
  return (
    <ol className={styles.episodes}>
      {episodes.map((episode) => {
        const key = `${season.number}x${episode.number}`;
        return (
          <li
            key={episode.number}
            className={styles.episode}
            data-checkable={progress ? '' : undefined}
          >
            {progress && (
              // A 44 px target around a box of the usual size.
              <label className={styles.checkTarget}>
                <input
                  type="checkbox"
                  className={styles.check}
                  aria-label={words.title.episodeWatched(
                    nameOf(season, words),
                    String(episode.number),
                  )}
                  checked={progress.watched.has(key)}
                  disabled={progress.saving}
                  onChange={(event) =>
                    progress.onEpisode(season.number, episode.number, event.target.checked)
                  }
                />
              </label>
            )}
            <span
              className={styles.episodeName}
              lang={episode.name !== null ? (language ?? undefined) : undefined}
            >
              {episode.name === null
                ? words.title.episode(String(episode.number))
                : `${episode.number}. ${episode.name}`}
            </span>{' '}
            <span className={styles.facts}>{episodeFactsOf(episode, words)}</span>
          </li>
        );
      })}
    </ol>
  );
}

function hasAired(airDate: string | null, today: string): boolean {
  return airDate !== null && airDate <= today;
}

function nameOf({ name, number }: Season, { title }: Words): string {
  return name ?? (number === 0 ? title.specials : title.season(String(number)));
}

function factsOf(
  { number, episodeCount, airDate, episodes }: Season,
  words: Words,
  progress?: SeasonsProgress,
): string {
  const facts = [formatPlural(episodeCount, words.title.episodes, words)];
  if (airDate !== null) facts.push(airDate.slice(0, 4));
  if (progress && episodes) {
    const watched = episodes.filter((episode) =>
      progress.watched.has(`${number}x${episode.number}`),
    );
    if (watched.length > 0) facts.push(formatPlural(watched.length, words.title.watched, words));
  }
  return facts.join(' · ');
}

function episodeFactsOf({ airDate, runtimeMinutes }: Episode, words: Words): string {
  return [
    airDate && formatDate(airDate, words),
    runtimeMinutes && formatRuntime(runtimeMinutes, words),
  ]
    .filter(Boolean)
    .join(' · ');
}
