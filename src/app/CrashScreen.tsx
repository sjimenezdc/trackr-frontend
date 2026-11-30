import button from '../ui/button.module.css';
import { EmptyState } from '../ui/EmptyState';
import { PageTitle } from '../ui/PageTitle';

interface Props {
  onReload?: () => void;
}

/** Shown instead of a page that crashed. Going to another page leaves it. */
export function CrashScreen({ onReload = () => window.location.reload() }: Props) {
  return (
    <>
      <PageTitle>Something went wrong</PageTitle>
      <EmptyState
        action={
          <button type="button" className={button.button} onClick={onReload}>
            Reload
          </button>
        }
      >
        This page could not be shown.
      </EmptyState>
    </>
  );
}
