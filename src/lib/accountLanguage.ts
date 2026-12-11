import type { SessionStore } from './session';

/**
 * Calls `onChange` with the language to ask the API in: the account's when signed in, else null
 * (the browser's own). Now, and each time it changes. Returns a function that stops it.
 */
export function followAccountLanguage(
  store: SessionStore,
  onChange: (language: string | null) => void,
): () => void {
  let current: string | null | undefined;
  const update = (): void => {
    const session = store.get();
    const language = session.status === 'signedIn' ? session.user.language : null;
    if (language === current) return;
    current = language;
    onChange(language);
  };
  update();
  return store.subscribe(update);
}
