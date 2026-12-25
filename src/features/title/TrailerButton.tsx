import { useMemo, useRef, useState } from 'react';
import type { Video } from '../../api/types';
import { formatPlural } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import styles from './TrailerButton.module.css';
import { TrailerSheet } from './TrailerSheet';
import { firstVideo, groupVideos } from './videoGroups';

/**
 * "▶ Trailer" under the facts, with the number of videos (trailers.md D8), and the sheet it opens.
 * Nothing when there is nothing it could play.
 */
export function TrailerButton({
  videos,
  name,
  language = null,
}: {
  videos: readonly Video[];
  /** The title's name, at the top of the sheet. */
  name: string;
  /** What the name is in, for screen readers; null if unknown. */
  language?: string | null;
}) {
  const words = useWords();
  const groups = useMemo(() => groupVideos(videos), [videos]);
  const first = firstVideo(groups);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  if (first === null) return null;

  const close = () => {
    // Closing stops the video: the sheet, and its frame, are gone.
    setOpen(false);
    button.current?.focus();
  };
  return (
    <>
      <button
        ref={button}
        type="button"
        className={styles.button}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <span aria-hidden="true">▶</span>{' '}
        {groups.trailers.length > 0
          ? words.trailers.trailer
          : groups.shorts.length > 0
            ? words.trailers.shorts
            : words.trailers.videos}{' '}
        <small className={styles.count}>
          {formatPlural(videos.length, words.trailers.count, words)}
        </small>
      </button>
      {open && (
        <TrailerSheet
          name={name}
          language={language}
          groups={groups}
          first={first}
          onClose={close}
        />
      )}
    </>
  );
}
