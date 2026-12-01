import { Section } from '../../ui/Section';
import styles from './Synopsis.module.css';

export function Synopsis({ text }: { text: string | null }) {
  if (text === null || text.trim() === '') return null;
  return (
    <Section title="Synopsis">
      <p className={styles.text}>{text}</p>
    </Section>
  );
}
