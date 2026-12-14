import { useEffect, useEffectEvent, useState } from 'react';
import type { InLanguage } from '../../api/client';
import type { Async } from '../../lib/useAsync';

/** How long the API is given to fetch the title in the asked language, before it is asked again. */
export const WAIT_MS = 3000;
/** How many times it is asked again, at most. */
export const TRIES = 2;

/**
 * The answer, put in `language` when it came in another. The API answers a title it hasn't fetched in
 * the asked language in its default one, and fetches it in the background (`user-language.md` L5):
 * it is asked again a little later, and that answer takes the first's place without loading again,
 * if it is in `language`. One with no language said, or with nothing in that language, stays.
 */
export function useInLanguage<T>(
  key: string,
  answer: Async<InLanguage<T>>,
  language: string,
  load: (signal: AbortSignal) => Promise<InLanguage<T>>,
): Async<InLanguage<T>> {
  const [later, setLater] = useState<{ key: string; answer: InLanguage<T> } | null>(null);
  const first = answer.status === 'success' ? answer.data : null;
  const shown = later?.key === key ? later.answer : first;
  const other = shown?.language != null && !samePrimary(shown.language, language);
  const loadAgain = useEffectEvent(load);

  useEffect(() => {
    if (!other) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const ask = (tries: number) => {
      timer = setTimeout(() => {
        loadAgain(controller.signal).then(
          (next) => {
            if (controller.signal.aborted) return;
            if (next.language !== null && samePrimary(next.language, language)) {
              setLater({ key, answer: next });
            } else if (tries + 1 < TRIES) {
              ask(tries + 1);
            }
          },
          // What is shown stays: it is the title, only in another language.
          () => {},
        );
      }, WAIT_MS);
    };
    ask(0);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [key, other, language]);

  return answer.status === 'success' && shown !== first && shown !== null
    ? { ...answer, data: shown }
    : answer;
}

function samePrimary(a: string, b: string): boolean {
  return a.split('-')[0]!.toLowerCase() === b.split('-')[0]!.toLowerCase();
}
