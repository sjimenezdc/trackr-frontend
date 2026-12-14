import { Link } from 'react-router';
import type { ContinueItem } from '../../api/types';
import { SIGN_IN_PANEL_ID } from '../../lib/sessionContext';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import row from '../../ui/row.module.css';
import { Section } from '../../ui/Section';
import { ContinueCard, ContinueCardSkeleton } from './ContinueCard';

export type ContinueState =
  /** `canSignIn` is false if the website has no Google client. */
  | { status: 'signedOut'; canSignIn: boolean }
  | { status: 'loading' }
  | { status: 'error'; message: string; onRetry: () => void }
  /** `language`: what the titles are in (`Content-Language`), if the API said. */
  | { status: 'ready'; items: readonly ContinueItem[]; language: string | null };

export function ContinueSection({ state }: { state: ContinueState }) {
  const words = useWords();
  return (
    <Section
      title={words.continue.title}
      action={state.status === 'ready' && state.items.length > 0 ? <SeeAll /> : null}
    >
      <Content state={state} />
    </Section>
  );
}

function Content({ state }: { state: ContinueState }) {
  const words = useWords();
  switch (state.status) {
    case 'signedOut':
      return state.canSignIn ? (
        <EmptyState
          action={
            <button type="button" className={button.button} popoverTarget={SIGN_IN_PANEL_ID}>
              {words.account.signIn}
            </button>
          }
        >
          {words.continue.signedOut}
        </EmptyState>
      ) : (
        <EmptyState>{words.continue.nothingYet}</EmptyState>
      );
    case 'loading':
      return (
        <ul className={row.row} data-testid="continue-skeleton" aria-busy="true">
          {[0, 1, 2].map((index) => (
            <li key={index}>
              <ContinueCardSkeleton />
            </li>
          ))}
        </ul>
      );
    case 'error':
      return <ErrorState onRetry={state.onRetry}>{state.message}</ErrorState>;
    case 'ready':
      return state.items.length === 0 ? (
        <EmptyState>{words.continue.nothing}</EmptyState>
      ) : (
        <ul className={row.row}>
          {state.items.map((item) => (
            <li key={item.title.id}>
              <ContinueCard item={item} language={state.language} />
            </li>
          ))}
        </ul>
      );
  }
}

function SeeAll() {
  const words = useWords();
  return (
    <Link to="/library" aria-label={words.continue.seeAllLabel}>
      {words.continue.seeAll}
    </Link>
  );
}
