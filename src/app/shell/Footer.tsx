import styles from './Footer.module.css';

/** TMDB requires this notice, and its logo (still to come), wherever its data is used. */
export function Footer() {
  return (
    <footer className={styles.footer}>
      <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </footer>
  );
}
