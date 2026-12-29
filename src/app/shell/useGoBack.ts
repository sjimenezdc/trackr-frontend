import { useNavigate } from 'react-router';

/** Back to the page before, or to Home if this is the first one of the visit. */
export function useGoBack(): () => void {
  const navigate = useNavigate();

  return () => {
    if (historyIndex() > 0) void navigate(-1);
    else void navigate('/', { replace: true });
  };
}

/**
 * How many pages of the app are before this one. The location's key can't tell: it changes when
 * the entry is replaced, as the search page does while someone types, and Back would leave the site.
 * React Router keeps this number for itself, so a browser test makes sure that it still does.
 */
export function historyIndex(history: History = window.history): number {
  const state: unknown = history.state;
  const hasIndex = typeof state === 'object' && state !== null && 'idx' in state;
  return hasIndex && typeof state.idx === 'number' ? state.idx : 0;
}
