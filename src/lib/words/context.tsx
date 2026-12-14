import { createContext, use, useSyncExternalStore, type ReactNode } from 'react';
import { en, type Words } from './index';
import type { WordsStore } from './store';

/** The website's words. English unless a provider says otherwise, as in most tests. */
export const WordsContext = createContext<Words>(en);

/** The website's words, in the language it is shown in. */
export function useWords(): Words {
  return use(WordsContext);
}

/** Gives the store's words to everything inside, and the new ones when the language changes. */
export function WordsProvider({ store, children }: { store: WordsStore; children: ReactNode }) {
  const words = useSyncExternalStore(store.subscribe, store.get);
  return <WordsContext value={words}>{children}</WordsContext>;
}
