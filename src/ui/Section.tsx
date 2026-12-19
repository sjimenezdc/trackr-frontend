import { useId, type ReactNode } from 'react';
import styles from './Section.module.css';

interface Props {
  title: string;
  /** Beside the title, e.g. a "See all" link. */
  action?: ReactNode;
  /** For links to it ("#book-series"). */
  id?: string;
  children: ReactNode;
}

/** A titled part of a page. */
export function Section({ title, action, id: anchor, children }: Props) {
  const id = useId();
  return (
    <section id={anchor} className={styles.section} aria-labelledby={id}>
      <div className={styles.head}>
        <h2 id={id} className={styles.title}>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
