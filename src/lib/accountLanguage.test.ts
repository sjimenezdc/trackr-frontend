import { followAccountLanguage } from './accountLanguage';
import { createSessionStore, type SessionStore } from './session';

describe('accountLanguage', () => {
  describe('followAccountLanguage', () => {
    const ana = { id: 'a1', name: 'Ana', picture: null, language: 'es-ES' };
    let store: SessionStore;
    let changes: (string | null)[];

    beforeEach(() => {
      store = createSessionStore({ status: 'unknown' });
      changes = [];
      followAccountLanguage(store, (language) => changes.push(language));
    });

    describe('when someone signs in, changes the language and signs out', () => {
      beforeEach(() => {
        store.signIn(ana);
        store.signIn({ ...ana, name: 'Ana G.' });
        store.signIn({ ...ana, language: 'en-US' });
        store.signOut();
      });

      it("should follow the account's language, only when it changes, and the browser's after", () => {
        expect(changes).toEqual([null, 'es-ES', 'en-US', null]);
      });
    });
  });
});
