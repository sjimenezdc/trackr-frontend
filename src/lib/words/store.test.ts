import { createSessionStore, type SessionStore } from '../session';
import { createWordsStore, type WordsStore } from './store';

describe('store', () => {
  describe('createWordsStore', () => {
    const ana = (language: string) => ({ id: 'a1', name: 'Ana', picture: null, language });
    let session: SessionStore;
    let root: HTMLElement;
    let store: WordsStore;
    let changes: number;

    const create = (browserLanguages: string[]) => {
      store = createWordsStore({
        session,
        languages: ['en-US', 'es-ES'],
        browserLanguages,
        root,
      });
      changes = 0;
      store.subscribe(() => {
        changes += 1;
      });
    };

    beforeEach(() => {
      session = createSessionStore({ status: 'unknown' });
      root = document.createElement('html');
    });

    describe('when the browser is in Spanish and nobody is signed in', () => {
      beforeEach(() => {
        create(['es-MX', 'en']);
      });

      it('should be in Spanish, and say so on the page', () => {
        expect([store.get().language, root.lang]).toEqual(['es', 'es']);
      });
    });

    describe('when someone in English signs in, in a Spanish browser', () => {
      beforeEach(() => {
        create(['es-ES']);
        session.signIn(ana('en-US'));
      });

      it("should follow the account's language", () => {
        expect([store.get().language, root.lang, changes]).toEqual(['en', 'en', 1]);
      });
    });

    describe('when the account changes something else, then its language, then signs out', () => {
      let seen: string[];

      beforeEach(() => {
        create(['en-US']);
        seen = [];
        store.subscribe(() => seen.push(store.get().language));
        session.signIn(ana('en-US'));
        session.signIn({ ...ana('en-US'), name: 'Ana G.' });
        session.signIn(ana('es-ES'));
        session.signOut();
      });

      it("should change only with the language, and go back to the browser's", () => {
        expect(seen).toEqual(['es', 'en']);
      });
    });

    describe('when the account has a language the website does not list', () => {
      beforeEach(() => {
        create(['es-ES']);
        session.signIn(ana('fr-FR'));
      });

      it("should follow the browser's, as the API does", () => {
        expect(store.get().language).toBe('es');
      });
    });
  });
});
