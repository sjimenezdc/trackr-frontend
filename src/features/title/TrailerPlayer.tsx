import { useEffect, useState } from 'react';
import type { Video } from '../../api/types';
import { useWords } from '../../lib/words/context';
import styles from './TrailerPlayer.module.css';

/** How long a frame may take to load before it counts as failed (trailers.md D13). */
export const LOAD_TIMEOUT_MS = 10_000;

/** YouTube's player without its tracking cookies, started by the tap that opened it (D9). */
export function embedUrl(key: string, language: string): string {
  const query = new URLSearchParams({
    autoplay: '1',
    rel: '0',
    playsinline: '1',
    hl: language,
    cc_lang_pref: language,
  });
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?${query}`;
}

/** The video on YouTube itself, for when it can't play here. */
export function youTubeUrl(key: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(key)}`;
}

/**
 * Plays one video in a box of its shape: 16:9, or 9:16 for a vertical one (D10). Full screen is
 * YouTube's own (D12). A frame that hasn't loaded in 10 s says so (D13). The link to YouTube is
 * always under it (D9).
 */
export function TrailerPlayer({ video }: { video: Pick<Video, 'key' | 'name' | 'shape'> }) {
  const words = useWords();
  return (
    <div className={styles.player}>
      {/* One box for every video, so that it eases from one shape to the next (D10). */}
      <div className={styles.box} data-shape={video.shape === 'vertical' ? 'vertical' : 'wide'}>
        {/* A new video is a new frame, and a new wait. */}
        <Frame key={video.key} video={video} language={words.language} />
      </div>
      <a className={styles.link} href={youTubeUrl(video.key)} target="_blank" rel="noopener">
        {words.trailers.watchOnYouTube} <span aria-hidden="true">↗</span>
        <span className="visually-hidden"> {words.watch.newTab}</span>
      </a>
    </div>
  );
}

function Frame({ video, language }: { video: Pick<Video, 'key' | 'name'>; language: string }) {
  const words = useWords();
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>('loading');

  useEffect(() => {
    if (state !== 'loading') return;
    const timer = setTimeout(() => setState('failed'), LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [state]);

  return state === 'failed' ? (
    <p className={styles.failed} role="status">
      {words.trailers.didNotLoad}
    </p>
  ) : (
    <iframe
      className={styles.frame}
      src={embedUrl(video.key, language)}
      title={words.trailers.playerTitle(video.name)}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      onLoad={() => setState('loaded')}
    />
  );
}
