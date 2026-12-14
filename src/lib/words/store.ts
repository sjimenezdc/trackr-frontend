import type { SessionStore } from '../session';
import { matchLanguage, wordsFor, type Words } from './index';

export interface WordsStore {
  get(): Words;
  subscribe(listener: () => void): () => void;
}

interface Options {
  session: SessionStore;
  /** The languages the website lists, the default first. */
  languages: readonly [string, ...string[]];
  /** The browser's, most wanted first: `navigator.languages`. */
  browserLanguages: readonly string[];
  /** Its `lang` follows the words: `<html>`. */
  root: HTMLElement;
}

/**
 * The website's words: in the account's language when signed in and listed (as the API, which
 * ignores one no longer listed), else in the browser's (website-language.md W-D1). Sets `lang` on
 * `root` to match, now and on each change.
 */
export function createWordsStore({
  session,
  languages,
  browserLanguages,
  root,
}: Options): WordsStore {
  const listeners = new Set<() => void>();
  const choose = (): Words => {
    const current = session.get();
    const account = current.status === 'signedIn' ? current.user.language : null;
    return wordsFor(
      account !== null && languages.includes(account)
        ? account
        : matchLanguage(browserLanguages, languages),
    );
  };
  let words = choose();
  root.lang = words.language;

  session.subscribe(() => {
    const next = choose();
    if (next === words) return;
    words = next;
    root.lang = words.language;
    listeners.forEach((listener) => listener());
  });

  return {
    get: () => words,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
