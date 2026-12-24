import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import type { Episode, Season } from '../../api/types';
import { formatDate, formatDay, formatPlural, formatRuntime } from '../../lib/format';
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
  /** Where the user is: its season is the one shown first. */
  next?: { season: number; episode: number } | null;
  /** A line then says what signing in adds (D11). Not while the session is still being found out. */
  signedOut?: boolean;
  /** 'YYYY-MM-DD' in UTC: what airs later has no check, but its date (D8). */
  today: string;
  /** What the names from the API are in (`Content-Language`), for screen readers. */
  language?: string | null;
}

/** One season at a time, picked from a row of tabs (season-tabs.md, D1). */
export function Seasons({
  seasons,
  progress,
  next = null,
  signedOut = false,
  today,
  language = null,
}: Props) {
  const words = useWords();
  const id = useId();
  // Until someone picks one, the first to show follows what is known (D2): it may load later.
  const [picked, setPicked] = useState<number | null>(null);
  const tabs = useRef(new Map<number, HTMLButtonElement>());
  const list = useRef<HTMLDivElement>(null);
  const shown =
    seasons.find(({ number }) => number === picked) ?? firstShown(seasons, progress, next);

  // The chosen tab in sight, when the row scrolls. Only the row moves, never the page.
  useEffect(() => {
    const tab = shown && tabs.current.get(shown.number);
    const row = list.current;
    if (!tab || !row) return;
    const start = tab.offsetLeft - row.offsetLeft;
    if (start < row.scrollLeft || start + tab.offsetWidth > row.scrollLeft + row.clientWidth) {
      row.scrollLeft = start - (row.clientWidth - tab.offsetWidth) / 2;
    }
  }, [shown]);

  if (!shown) return null;

  const choose = (season: Season) => {
    setPicked(season.number);
    tabs.current.get(season.number)?.focus();
  };
  // Arrows, Home and End move between the tabs and choose them, as tabs do.
  const onKeyDown = (event: KeyboardEvent) => {
    const at = seasons.indexOf(shown);
    const to = {
      ArrowRight: (at + 1) % seasons.length,
      ArrowLeft: (at - 1 + seasons.length) % seasons.length,
      Home: 0,
      End: seasons.length - 1,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    choose(seasons[to]!);
  };
  const tabId = (season: Season) => `${id}-tab-${season.number}`;
  const panelId = `${id}-panel`;
  const name = nameOf(shown, words);

  return (
    <Section title={words.title.seasons}>
      {progress && (
        <p role="status" className={styles.message}>
          {progress.saving ? words.title.saving : progress.error}
        </p>
      )}
      <div ref={list} role="tablist" aria-label={words.title.seasons} className={styles.tabs}>
        {seasons.map((season) => {
          const chosen = season === shown;
          const short =
            season.number === 0
              ? words.title.specials
              : words.title.seasonTab(String(season.number));
          const full = nameOf(season, words);
          // What is shown comes first, so that it can be said aloud to pick it (WCAG 2.5.3).
          const label = full === short ? full : `${short}, ${full}`;
          return (
            <button
              key={season.number}
              ref={(tab) => {
                if (tab) tabs.current.set(season.number, tab);
                else tabs.current.delete(season.number);
              }}
              type="button"
              role="tab"
              id={tabId(season)}
              aria-selected={chosen}
              aria-controls={chosen ? panelId : undefined}
              aria-label={label}
              tabIndex={chosen ? 0 : -1}
              className={styles.tab}
              onClick={() => choose(season)}
              onKeyDown={onKeyDown}
            >
              {short}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={panelId}
        aria-labelledby={`${id}-name`}
        className={`${panel.panel} ${styles.season}`}
      >
        <div className={styles.head}>
          {/* "Season 1" is the website's own, in the page's language. */}
          <h3
            id={`${id}-name`}
            className={styles.name}
            lang={shown.name !== null ? (language ?? undefined) : undefined}
          >
            {name}
          </h3>
          <span className={styles.facts}>{factsOf(shown, words, progress)}</span>
        </div>
        {progress && <SeasonButton season={shown} progress={progress} />}
        <Episodes season={shown} progress={progress} today={today} language={language} />
      </div>
      {signedOut && <p className={styles.signIn}>{words.title.signInToTrack}</p>}
    </Section>
  );
}

/**
 * The season shown until one is picked (D2): where the next episode is; else the last with a
 * watched episode; else season 1, or the first there is (Specials, if it is the only one).
 */
function firstShown(
  seasons: readonly Season[],
  progress: SeasonsProgress | undefined,
  next: { season: number } | null,
): Season | undefined {
  const ofNext = next && seasons.find(({ number }) => number === next.season);
  if (ofNext) return ofNext;
  const watched = progress
    ? seasons.filter(({ number }) =>
        [...progress.watched].some((key) => key.startsWith(`${number}x`)),
      )
    : [];
  return watched.at(-1) ?? seasons.find(({ number }) => number > 0) ?? seasons[0];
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
  today,
  language,
}: {
  season: Season;
  progress?: SeasonsProgress;
  today: string;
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
        // Only what has aired can be watched (D8): the rest says when it comes out.
        const aired = hasAired(episode.airDate, today);
        return (
          <li key={episode.number} className={styles.episode}>
            <span className={styles.number}>{episode.number}</span>
            <span className={styles.text}>
              <span
                className={styles.episodeName}
                lang={episode.name !== null ? (language ?? undefined) : undefined}
              >
                {episode.name ?? words.title.episode(String(episode.number))}
              </span>{' '}
              <span className={styles.facts}>
                {episodeFactsOf(episode, aired ? episode.airDate : null, words)}
              </span>
            </span>
            {!aired ? (
              <span className={styles.airs}>
                <span className="visually-hidden">{words.title.notOutYet} </span>
                {episode.airDate === null
                  ? words.title.dateTba
                  : airsOn(episode.airDate, today, words)}
              </span>
            ) : (
              progress && (
                // A 44 px target around a round box.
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
              )
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** When an episode comes out: as the feed says days ("Tomorrow", "Jan 12"), with the year if not this one. */
function airsOn(date: string, today: string, words: Words): string {
  return date.slice(0, 4) === today.slice(0, 4)
    ? formatDay(date, today, words)
    : formatDate(date, words);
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

function episodeFactsOf({ runtimeMinutes }: Episode, airDate: string | null, words: Words): string {
  return [
    airDate && formatDate(airDate, words),
    runtimeMinutes && formatRuntime(runtimeMinutes, words),
  ]
    .filter(Boolean)
    .join(' · ');
}
