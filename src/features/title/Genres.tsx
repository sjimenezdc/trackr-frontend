import type { Title } from '../../api/types';
import { useWords } from '../../lib/words/context';
import styles from './Genres.module.css';

export function Genres({ genres }: { genres: Title['genres'] }) {
  const { title } = useWords();
  if (genres.length === 0) return null;
  return (
    <ul className={styles.genres} aria-label={title.genres}>
      {[...new Set(genres)].map((genre) => (
        <li key={genre} className={styles.genre}>
          {genre}
        </li>
      ))}
    </ul>
  );
}
