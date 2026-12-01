import styles from './Skeleton.module.css';

/** Holds the place of something that is loading. Takes its size from `className`. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <span className={`${styles.skeleton} ${className}`} aria-hidden="true" />;
}
