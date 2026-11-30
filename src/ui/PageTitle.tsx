import { useEffect } from 'react';
import styles from './PageTitle.module.css';

interface Props {
  children: string;
  /** The browser tab's title, if it isn't the heading followed by the product's name. */
  tab?: string;
  /** Only for screen readers, on pages that show no title. */
  hidden?: boolean;
}

/** The page's main heading, which also names the browser tab. */
export function PageTitle({ children, tab = `${children} · Trackr`, hidden = false }: Props) {
  useEffect(() => {
    document.title = tab;
  }, [tab]);

  return <h1 className={hidden ? 'visually-hidden' : styles.title}>{children}</h1>;
}
