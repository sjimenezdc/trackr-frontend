import { useWords } from '../../lib/words/context';
import styles from './Footer.module.css';

/** TMDB requires this notice, and its logo (still to come), wherever its data is used. */
export function Footer() {
  const { shell } = useWords();
  return (
    <footer className={styles.footer}>
      <p>{shell.tmdbNotice}</p>
    </footer>
  );
}
