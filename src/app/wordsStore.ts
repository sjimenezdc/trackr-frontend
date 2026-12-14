import { createWordsStore } from '../lib/words/store';
import { catalogLanguages } from './language';
import { sessionStore } from './sessionStore';

/** The website's words, following the account or the browser. Importing this sets `<html lang>`. */
export const wordsStore = createWordsStore({
  session: sessionStore,
  languages: catalogLanguages,
  browserLanguages: navigator.languages,
  root: document.documentElement,
});
