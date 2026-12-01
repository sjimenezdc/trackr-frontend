import styles from './BackButton.module.css';
import { BackIcon } from './icons/icons';

export function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={styles.back} onClick={onClick}>
      <BackIcon />
      Back
    </button>
  );
}
