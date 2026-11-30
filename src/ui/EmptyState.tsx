import type { ReactNode } from 'react';
import styles from './EmptyState.module.css';

interface Props {
  children: ReactNode;
  /** A link or button to go on from here. */
  action?: ReactNode;
}

/** Shown instead of content when there is none. */
export function EmptyState({ children, action }: Props) {
  return (
    <div className={styles.empty}>
      <p>{children}</p>
      {action}
    </div>
  );
}
