import { useTabTitle } from '../lib/useTabTitle';
import styles from './PageTitle.module.css';

interface Props {
  children: string;
  /** The browser tab's title, if it isn't the heading followed by the product's name. */
  tab?: string;
  /** Only for screen readers, on pages that show no title. */
  hidden?: boolean;
  /** The heading's language, if it isn't the page's: a title's name in Spanish. */
  lang?: string;
}

/** The page's main heading, which also names the browser tab. */
export function PageTitle({ children, tab = `${children} · Trackr`, hidden = false, lang }: Props) {
  useTabTitle(tab);

  return (
    <h1 className={hidden ? 'visually-hidden' : styles.title} lang={lang}>
      {children}
    </h1>
  );
}
