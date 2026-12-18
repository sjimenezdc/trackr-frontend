import panel from '../../ui/panel.module.css';
import type { TitleDetail } from '../../api/types';
import { useWords } from '../../lib/words/context';
import { Section } from '../../ui/Section';
import styles from './Synopsis.module.css';

/**
 * `language`: what the text is in, for screen readers; null if unknown. `source`: where it was
 * taken from, credited under it with a link (book-synopses.md S5); null if it needs no credit.
 */
export function Synopsis({
  text,
  language = null,
  source = null,
}: {
  text: string | null;
  language?: string | null;
  source?: TitleDetail['synopsisSource'];
}) {
  const words = useWords();
  if (text === null || text.trim() === '') return null;
  return (
    <Section title={words.titlePage.synopsis}>
      <div className={styles.body}>
        <p className={`${panel.panel} ${styles.text}`} lang={language ?? undefined}>
          {text}
        </p>
        {source && (
          <p className={styles.credit}>
            {words.titlePage.synopsisFrom}{' '}
            <a href={source.url} target="_blank" rel="noopener">
              {source.name} <span className="visually-hidden">{words.watch.newTab}</span>
            </a>
          </p>
        )}
      </div>
    </Section>
  );
}
