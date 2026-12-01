import button from './button.module.css';
import { EmptyState } from './EmptyState';

interface Props {
  children: string;
  onRetry: () => void;
}

/** Shown instead of content that could not be loaded. */
export function ErrorState({ children, onRetry }: Props) {
  return (
    <div role="alert">
      <EmptyState
        action={
          <button type="button" className={button.button} onClick={onRetry}>
            Try again
          </button>
        }
      >
        {children}
      </EmptyState>
    </div>
  );
}
