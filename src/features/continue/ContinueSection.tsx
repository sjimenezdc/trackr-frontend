import { Link } from 'react-router';
import { EmptyState } from '../../ui/EmptyState';
import row from '../../ui/row.module.css';
import { Section } from '../../ui/Section';
import { ContinueCard, type ContinueItem } from './ContinueCard';

export function ContinueSection({ items }: { items: readonly ContinueItem[] }) {
  if (items.length === 0) {
    return (
      <Section title="Continue">
        <EmptyState>
          Nothing to continue yet. What you are reading and watching will show up here.
        </EmptyState>
      </Section>
    );
  }
  return (
    <Section
      title="Continue"
      action={
        <Link to="/library" aria-label="See all you are reading and watching">
          See all
        </Link>
      }
    >
      <ul className={row.row}>
        {items.map((item) => (
          <li key={item.titleId}>
            <ContinueCard item={item} />
          </li>
        ))}
      </ul>
    </Section>
  );
}
