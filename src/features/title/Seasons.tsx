import type { Episode, Season } from '../../api/types';
import { formatDate, formatRuntime } from '../../lib/format';
import panel from '../../ui/panel.module.css';
import { Section } from '../../ui/Section';
import styles from './Seasons.module.css';

export function Seasons({ seasons }: { seasons: readonly Season[] }) {
  if (seasons.length === 0) return null;
  return (
    <Section title="Seasons">
      <ul className={styles.seasons}>
        {seasons.map((season) => (
          <li key={season.number}>
            <details className={`${panel.panel} ${styles.season}`}>
              <summary className={styles.summary}>
                <h3 className={styles.name}>{nameOf(season)}</h3>
                <span className={styles.facts}>{factsOf(season)}</span>
              </summary>
              <Episodes episodes={season.episodes} />
            </details>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Episodes({ episodes }: { episodes: Season['episodes'] }) {
  if (episodes === null) {
    return <p className={styles.note}>The episodes of this season are not available yet.</p>;
  }
  if (episodes.length === 0) {
    return <p className={styles.note}>This season has no episodes yet.</p>;
  }
  return (
    <ol className={styles.episodes}>
      {episodes.map((episode) => (
        <li key={episode.number} className={styles.episode}>
          <span className={styles.episodeName}>
            {episode.name === null
              ? `Episode ${episode.number}`
              : `${episode.number}. ${episode.name}`}
          </span>{' '}
          <span className={styles.facts}>{episodeFactsOf(episode)}</span>
        </li>
      ))}
    </ol>
  );
}

function nameOf({ name, number }: Season): string {
  return name ?? (number === 0 ? 'Specials' : `Season ${number}`);
}

function factsOf({ episodeCount, airDate }: Season): string {
  const episodes = `${episodeCount} ${episodeCount === 1 ? 'episode' : 'episodes'}`;
  return airDate === null ? episodes : `${episodes} · ${airDate.slice(0, 4)}`;
}

function episodeFactsOf({ airDate, runtimeMinutes }: Episode): string {
  return [airDate && formatDate(airDate), runtimeMinutes && formatRuntime(runtimeMinutes)]
    .filter(Boolean)
    .join(' · ');
}
