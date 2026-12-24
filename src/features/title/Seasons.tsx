import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Episode, Season } from '../../api/types';
import { formatDate, formatDay, formatPlural, formatRuntime } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import type { Words } from '../../lib/words/index';
import panel from '../../ui/panel.module.css';
import { Skeleton } from '../../ui/Skeleton';
import { Section } from '../../ui/Section';
import styles from './Seasons.module.css';

/** The control a change was asked from: its saving and its error show there (D9). */
export type Asked =
  | { kind: 'episode'; season: number; episode: number; watched: boolean }
  | { kind: 'season'; season: number; watched: boolean }
  | { kind: 'next'; season: number; episode: number };

/** The progress before it is known: loading, or failed with a way to load it again (D10). */
export interface ProgressLoad {
  status: 'loading' | 'failed';
  retry: () => void;
}

/** What the signed-in user has watched, and how to change it. */
export interface SeasonsProgress {
  /** Watched episodes, as '1x3'. */
  watched: ReadonlySet<string>;
  /** 'YYYY-MM-DD' in UTC: episodes that air later can't be part of "Mark season". */
  today: string;
  /** The first aired episode not watched: Up next, and the season shown first. */
  next: { season: number; episode: number } | null;
  /** A change is being saved: nothing can be changed until it is. */
  saving: boolean;
  /** Why the last change failed. */
  error: string | null;
  /** Where the change being saved, or the one that failed, was asked from. */
  asked: Asked | null;
  /** Asks for the failed change again. */
  onRetry: () => void;
  onEpisode: (season: number, episode: number, watched: boolean) => void;
  onSeason: (season: number, watched: boolean) => void;
  /** Marks Up next, as the tracking bar's ✓ does. */
  onWatched: (season: number, episode: number) => void;
}

interface Props {
  seasons: readonly Season[];
  /** Without it, there is nothing to check or change. */
  progress?: SeasonsProgress;
  /** Signed in, before the progress is known: loading, or failed (D10). */
  load?: ProgressLoad;
  /** A line then says what signing in adds (D11). Not while the session is still being found out. */
  signedOut?: boolean;
  /** 'YYYY-MM-DD' in UTC: what airs later has no check, but its date (D8). */
  today: string;
  /** What the names from the API are in (`Content-Language`), for screen readers. */
  language?: string | null;
}

/** A season shows this many after Up next (or from its start), then "Show all" (D6). */
const SHORT = 3;

/** One season at a time, picked from a row of tabs (season-tabs.md, D1). */
export function Seasons({
  seasons,
  progress,
  load,
  signedOut = false,
  today,
  language = null,
}: Props) {
  const words = useWords();
  const id = useId();
  // Until someone picks one, the first to show follows what is known (D2): it may load later.
  const [picked, setPicked] = useState<number | null>(null);
  // The seasons shown in full, while the page is open.
  const [full, setFull] = useState<ReadonlySet<number>>(new Set());
  const tabs = useRef(new Map<number, HTMLButtonElement>());
  const list = useRef<HTMLDivElement>(null);
  const shown = seasons.find(({ number }) => number === picked) ?? firstShown(seasons, progress);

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
  const listId = `${id}-episodes`;
  const counts = progress && countsOf(shown, progress.watched, today);

  // Up next, when the next episode is in this season and known (D5).
  const upNext =
    progress?.next?.season === shown.number
      ? shown.episodes?.find(({ number }) => number === progress.next!.episode)
      : undefined;
  // The short list (D6): the few after Up next, or the first few, until shown in full.
  const episodes = shown.episodes ?? [];
  const inFull = full.has(shown.number) || episodes.length <= SHORT + 1;
  const from = upNext ? episodes.indexOf(upNext) + 1 : 0;
  const listed = inFull ? episodes : episodes.slice(from, from + SHORT);

  // What is saving, or failed, shows on the control it was asked from (D9).
  const asked = progress?.asked ?? null;
  const busy = progress?.saving ? asked : null;
  const failed = progress?.error && asked ? asked : null;
  // Where the message goes: under that episode's row, in Up next, else under the season's head.
  const failedRow =
    failed?.kind === 'episode' &&
    failed.season === shown.number &&
    listed.some(({ number }) => number === failed.episode)
      ? failed
      : null;
  const failedNext = failed?.kind === 'next' && upNext?.number === failed.episode;
  const failedHead = failed !== null && failedRow === null && !failedNext;
  const errorId = `${id}-error`;
  const failure = progress && (
    <p id={errorId} className={styles.failed}>
      {progress.error}{' '}
      <button type="button" className={styles.retry} onClick={progress.onRetry}>
        {words.errors.retry}
      </button>
    </p>
  );

  return (
    <Section title={words.title.seasons}>
      {progress && (
        // Said by screen readers; what is seen shows by the control (D9).
        <p role="status" className="visually-hidden">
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
          const name = nameOf(season, words);
          const tally = progress ? countsOf(season, progress.watched, today) : null;
          const counted = tally !== null && tally.aired > 0;
          // What is shown comes first, so it can be said aloud to pick it (WCAG 2.5.3); then the
          // whole name and the count.
          const label = [
            short,
            ...(name === short ? [] : [name]),
            ...(counted
              ? [words.title.seasonWatched(String(tally.watched), String(tally.aired))]
              : []),
          ].join(', ');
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
              {/* Drawn, not text: the name already says it, and must start with what is seen. */}
              {counted &&
                (tally.watched === tally.aired ? (
                  <svg viewBox="0 0 24 24" className={styles.tick} aria-hidden="true">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                ) : (
                  <span className={styles.tally} data-tally={`${tally.watched}/${tally.aired}`} />
                ))}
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
            {nameOf(shown, words)}
          </h3>
          <div className={styles.line}>
            <span className={styles.facts}>{factsOf(shown, words)}</span>
            {progress && counts && counts.aired > 0 && (
              <button
                type="button"
                className={styles.link}
                disabled={progress.saving}
                onClick={() => progress.onSeason(shown.number, counts.watched < counts.aired)}
              >
                {busy?.kind === 'season' && busy.season === shown.number && (
                  <span className={styles.spinner} aria-hidden="true" />
                )}
                {counts.watched < counts.aired
                  ? formatPlural(counts.aired, words.title.markAll, words)
                  : words.title.unmarkAll}
              </button>
            )}
          </div>
          {counts && counts.aired > 0 && (
            <>
              <div className={styles.bar} aria-hidden="true">
                <i style={{ width: `${(100 * counts.watched) / counts.aired}%` }} />
              </div>
              <span className={styles.count}>
                {words.title.seasonWatched(String(counts.watched), String(counts.aired))}
              </span>
            </>
          )}
          {load?.status === 'loading' && (
            <>
              <Skeleton className={styles.barSkeleton} />
              <Skeleton className={styles.countSkeleton} />
            </>
          )}
          {load?.status === 'failed' && (
            <p className={styles.failed}>
              {words.title.progressNotLoaded}{' '}
              <button type="button" className={styles.retry} onClick={load.retry}>
                {words.errors.retry}
              </button>
            </p>
          )}
          {failedHead && failure}
        </div>
        {progress && upNext && (
          <div className={styles.upNext}>
            <span className={styles.upNextLabel}>{words.title.upNext}</span>
            <div className={styles.upNextRow}>
              <span className={styles.text}>
                <span
                  id={`${id}-next`}
                  className={styles.episodeName}
                  lang={upNext.name !== null ? (language ?? undefined) : undefined}
                >
                  {words.title.episodeCode(
                    String(upNext.number),
                    upNext.name ?? words.title.episode(String(upNext.number)),
                  )}
                </span>
                <span className={styles.facts}>
                  {episodeFactsOf(upNext, upNext.airDate, words)}
                </span>
              </span>
              <button
                type="button"
                className={styles.watched}
                aria-describedby={`${id}-next`}
                disabled={progress.saving}
                onClick={() => progress.onWatched(shown.number, upNext.number)}
              >
                {busy?.kind === 'next' ? (
                  <span className={styles.spinner} aria-hidden="true" />
                ) : (
                  <svg viewBox="0 0 24 24" className={styles.tick} aria-hidden="true">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                )}
                {words.title.watchedButton}
              </button>
            </div>
            {failedNext && failure}
          </div>
        )}
        <Episodes
          season={shown}
          listed={listed}
          id={listId}
          progress={progress}
          loading={load?.status === 'loading'}
          busy={busy?.kind === 'episode' ? busy : null}
          failed={failedRow && { ...failedRow, message: failure, errorId }}
          today={today}
          language={language}
        />
        {!inFull && (
          <button
            type="button"
            className={styles.more}
            aria-expanded={false}
            aria-controls={listId}
            onClick={() => setFull(new Set([...full, shown.number]))}
          >
            {words.title.showAllEpisodes(String(episodes.length))}
          </button>
        )}
      </div>
      {signedOut && <p className={styles.signIn}>{words.title.signInToTrack}</p>}
    </Section>
  );
}

/** How many of a season's episodes have aired, and how many of those are watched (D3). */
function countsOf(
  { number, episodes }: Season,
  watched: ReadonlySet<string>,
  today: string,
): { watched: number; aired: number } {
  const aired = (episodes ?? []).filter(({ airDate }) => hasAired(airDate, today));
  return {
    aired: aired.length,
    watched: aired.filter((episode) => watched.has(`${number}x${episode.number}`)).length,
  };
}

/**
 * The season shown until one is picked (D2): where the next episode is; else the last with a
 * watched episode; else season 1, or the first there is (Specials, if it is the only one).
 */
function firstShown(
  seasons: readonly Season[],
  progress: SeasonsProgress | undefined,
): Season | undefined {
  const next = progress?.next;
  const ofNext = next && seasons.find(({ number }) => number === next.season);
  if (ofNext) return ofNext;
  const watched = progress
    ? seasons.filter(({ number }) =>
        [...progress.watched].some((key) => key.startsWith(`${number}x`)),
      )
    : [];
  return watched.at(-1) ?? seasons.find(({ number }) => number > 0) ?? seasons[0];
}

function Episodes({
  season,
  listed,
  id,
  progress,
  loading,
  busy,
  failed,
  today,
  language,
}: {
  season: Season;
  /** Those to list: all, or the short list. */
  listed: readonly Episode[];
  id: string;
  progress?: SeasonsProgress;
  /** The progress is loading: grey checks hold their place. */
  loading: boolean;
  /** The episode being saved: its check shows the new state at once, and turns. */
  busy: Extract<Asked, { kind: 'episode' }> | null;
  /** The episode whose change failed, and the message to show under it. */
  failed: (Extract<Asked, { kind: 'episode' }> & { message: ReactNode; errorId: string }) | null;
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
    <ol id={id} className={styles.episodes}>
      {listed.map((episode) => {
        const key = `${season.number}x${episode.number}`;
        // Only what has aired can be watched (D8): the rest says when it comes out.
        const aired = hasAired(episode.airDate, today);
        const isBusy = busy?.season === season.number && busy.episode === episode.number;
        const isFailed = failed?.season === season.number && failed.episode === episode.number;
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
            ) : progress ? (
              // A 44 px target around a round box.
              <label className={`${styles.checkTarget} ${isBusy ? styles.saving : ''}`}>
                <input
                  type="checkbox"
                  className={`${styles.check} ${isFailed ? styles.wrong : ''}`}
                  aria-label={words.title.episodeWatched(
                    nameOf(season, words),
                    String(episode.number),
                  )}
                  aria-describedby={isFailed ? failed.errorId : undefined}
                  // What was asked shows at once, while it saves.
                  checked={isBusy ? busy.watched : progress.watched.has(key)}
                  disabled={progress.saving}
                  onChange={(event) =>
                    progress.onEpisode(season.number, episode.number, event.target.checked)
                  }
                />
              </label>
            ) : (
              loading && <Skeleton className={styles.checkSkeleton} />
            )}
            {isFailed && failed.message}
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

function factsOf({ episodeCount, airDate }: Season, words: Words): string {
  const facts = [formatPlural(episodeCount, words.title.episodes, words)];
  if (airDate !== null) facts.push(airDate.slice(0, 4));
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
