import { useRef, useState } from 'react';

/**
 * What the last mark left to say: done, or its undo failed (both with Undo, the second to try
 * again), or the mark failed.
 */
export type MarksNotice =
  { kind: 'marked' | 'undoFailed'; label: string; undoing: boolean } | { kind: 'failed' };

export interface Marks {
  /** The keys of what was marked here and not put back: shown no more. */
  hidden: ReadonlySet<string>;
  /** The key being marked, if any. */
  saving: string | null;
  notice: MarksNotice | null;
  /**
   * Marks something: `run` saves it and resolves to what puts it back. Once it has, the key is
   * hidden and the notice offers Undo, until the next mark. Ignored while another is saving.
   */
  mark: (key: string, label: string, run: () => Promise<() => Promise<void>>) => void;
  /** Puts back the last mark, if it can be. */
  undo: () => void;
}

interface State {
  scope: string | null;
  hidden: ReadonlySet<string>;
  saving: string | null;
  notice: MarksNotice | null;
}

/**
 * Marks done from a list, each hiding its row, with Undo for the last one (feed.md N-D21, N-D22).
 * Starts again when `scope` changes (another user): nothing hidden for one shows for another.
 * Undo stays offered until the next mark, not for a set time (WCAG 2.2.1).
 */
export function useMarks(scope: string | null): Marks {
  const empty = (): State => ({ scope, hidden: new Set(), saving: null, notice: null });
  const [state, setState] = useState<State>(empty);
  if (state.scope !== scope) setState(empty());
  const current = state.scope === scope ? state : empty();
  // The last mark's key, whose it is, and how to put it back; replaced by the next mark.
  const last = useRef<{ key: string; scope: string | null; undo: () => Promise<void> } | null>(
    null,
  );

  const update = (forScope: string | null, change: (state: State) => State) =>
    setState((state) => (state.scope === forScope ? change(state) : state));

  return {
    ...current,
    mark(key, label, run) {
      if (current.saving !== null) return;
      const forScope = scope;
      update(forScope, (state) => ({ ...state, saving: key, notice: null }));
      run().then(
        (undo) => {
          last.current = { key, scope: forScope, undo };
          update(forScope, (state) => ({
            ...state,
            hidden: new Set([...state.hidden, key]),
            saving: null,
            notice: { kind: 'marked', label, undoing: false },
          }));
        },
        () => {
          update(forScope, (state) => ({ ...state, saving: null, notice: { kind: 'failed' } }));
        },
      );
    },
    undo() {
      const done = last.current;
      const { notice } = current;
      if (!done || done.scope !== scope) return;
      if (notice === null || notice.kind === 'failed' || notice.undoing) return;
      const forScope = scope;
      update(forScope, (state) => ({ ...state, notice: { ...notice, undoing: true } }));
      done.undo().then(
        () => {
          if (last.current === done) last.current = null;
          update(forScope, (state) => {
            const hidden = new Set(state.hidden);
            hidden.delete(done.key);
            return { ...state, hidden, notice: null };
          });
        },
        () => {
          update(forScope, (state) => ({
            ...state,
            notice: { kind: 'undoFailed', label: notice.label, undoing: false },
          }));
        },
      );
    },
  };
}
