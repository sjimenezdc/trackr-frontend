import { useEffect, useId, useRef, useState } from 'react';
import type { Video } from '../../api/types';
import { formatMonth } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import { TrailerPlayer } from './TrailerPlayer';
import styles from './TrailerSheet.module.css';
import type { VideoGroups } from './videoGroups';

/** YouTube's own picture of a video (D11), loaded only while the sheet is open. */
export function pictureUrl(key: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(key)}/hqdefault.jpg`;
}

/**
 * The title's videos over the page (trailers.md D1): the whole screen on a phone, a dialog from
 * 64rem. It plays `first` at once, and a tapped row in the same player. ✕ and Escape close it
 * (D14); `onClose` then removes it, which stops the video, and gives focus back.
 */
export function TrailerSheet({
  name,
  language = null,
  groups,
  first,
  onClose,
}: {
  name: string;
  language?: string | null;
  groups: VideoGroups;
  first: Video;
  onClose: () => void;
}) {
  const words = useWords();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [playing, setPlaying] = useState(first);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    // Inside, focus starts on the player (D14).
    element.querySelector('iframe')?.focus();
    return () => element.close();
  }, []);

  const rows = (videos: readonly Video[]) => (
    <ul className={styles.rows}>
      {videos.map((video) => (
        <li key={video.key}>
          <VideoRow
            video={video}
            playing={video.key === playing.key}
            onPlay={() => setPlaying(video)}
          />
        </li>
      ))}
    </ul>
  );
  const trailers = groups.trailers.length > 0 && (
    <section key="trailers" aria-labelledby={`${heading}-trailers`}>
      <h3 id={`${heading}-trailers`} className={styles.group}>
        {words.trailers.trailers} · {groups.trailers.length}
      </h3>
      {rows(groups.trailers)}
    </section>
  );
  const shorts = groups.shorts.length > 0 && (
    <section key="shorts" aria-labelledby={`${heading}-shorts`}>
      <h3 id={`${heading}-shorts`} className={styles.group}>
        {words.trailers.shorts} · {groups.shorts.length}
      </h3>
      <ul className={styles.cards}>
        {groups.shorts.map((video) => (
          <li key={video.key}>
            <ShortCard
              video={video}
              playing={video.key === playing.key}
              onPlay={() => setPlaying(video)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    // A modal <dialog>: Tab stays inside, Escape closes it.
    <dialog ref={dialog} className={styles.sheet} aria-labelledby={heading} onClose={onClose}>
      <div className={styles.bar}>
        <h2 id={heading} className={styles.name} lang={language ?? undefined}>
          {name}
        </h2>
        <button
          type="button"
          className={styles.close}
          aria-label={words.trailers.close}
          onClick={() => dialog.current?.close()}
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      <div className={styles.main}>
        <div className={styles.stage}>
          <TrailerPlayer video={playing} />
        </div>
        <div className={styles.list}>
          {/* While a Short plays, the Shorts come first (D7). */}
          {playing.shape === 'vertical' ? [shorts, trailers] : [trailers, shorts]}
          {groups.more.length > 0 && (
            // Folded, unless it is all there is.
            <details
              className={styles.more}
              open={(groups.trailers.length === 0 && groups.shorts.length === 0) || undefined}
            >
              <summary className={styles.summary}>
                {words.trailers.moreVideos} · {groups.more.length}
              </summary>
              {rows(groups.more)}
            </details>
          )}
        </div>
      </div>
    </dialog>
  );
}

/** A Short: its 9:16 picture, and its name under it. */
function ShortCard({
  video,
  playing,
  onPlay,
}: {
  video: Video;
  playing: boolean;
  onPlay: () => void;
}) {
  const words = useWords();
  return (
    <button
      type="button"
      className={styles.card}
      aria-current={playing || undefined}
      onClick={onPlay}
    >
      <img className={styles.cardPicture} src={pictureUrl(video.key)} alt="" loading="lazy" />
      <span className={styles.cardName} lang={video.language ?? undefined}>
        {video.name}
      </span>
      {/* Spaces between the parts of the button's name: not shown, between flex items. */}
      {playing && ' '}
      {playing && <span className="visually-hidden">{words.trailers.playing}</span>}
    </button>
  );
}

function VideoRow({
  video,
  playing,
  onPlay,
}: {
  video: Video;
  playing: boolean;
  onPlay: () => void;
}) {
  const words = useWords();
  return (
    <button
      type="button"
      className={styles.row}
      aria-current={playing || undefined}
      onClick={onPlay}
    >
      <img className={styles.picture} src={pictureUrl(video.key)} alt="" loading="lazy" />
      <span className={styles.text}>
        <span className={styles.videoName} lang={video.language ?? undefined}>
          {video.name}
        </span>{' '}
        <span className={styles.facts}>
          {words.trailers.kinds[video.type]} · {formatMonth(video.publishedAt, words)}
        </span>
      </span>
      {playing && ' '}
      {playing && <span className={styles.now}>{words.trailers.playing}</span>}
    </button>
  );
}
