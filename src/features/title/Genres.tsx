import type { Title } from '../../api/types';
import styles from './Genres.module.css';

export function Genres({ genres }: { genres: Title['genres'] }) {
  if (genres.length === 0) return null;
  return (
    <ul className={styles.genres} aria-label="Genres">
      {[...new Set(genres)].map((genre) => (
        <li key={genre} className={styles.genre}>
          {genre}
        </li>
      ))}
    </ul>
  );
}
