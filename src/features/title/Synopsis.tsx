import panel from '../../ui/panel.module.css';
import { Section } from '../../ui/Section';
import styles from './Synopsis.module.css';

/** `language`: what the text is in, for screen readers; null if unknown. */
export function Synopsis({
  text,
  language = null,
}: {
  text: string | null;
  language?: string | null;
}) {
  if (text === null || text.trim() === '') return null;
  return (
    <Section title="Synopsis">
      <p className={`${panel.panel} ${styles.text}`} lang={language ?? undefined}>
        {text}
      </p>
    </Section>
  );
}
