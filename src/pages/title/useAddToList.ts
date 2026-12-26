import { useState } from 'react';
import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/errorMessage';
import { createList, listMyLists, setListItem } from '../../api/lists';
import type { ListSummary } from '../../api/types';
import type { AddResult, CreateResult, NewItem } from '../../features/lists/AddToListSheet';
import { formatNumber } from '../../lib/format';
import { MAX_LIST_NAME } from '../../lib/listLimits';
import { useAsync, type Async } from '../../lib/useAsync';
import { useWords } from '../../lib/words/context';

/** As many as the API gives at once: two pages at most, as a user has up to 200 lists. */
const PAGE = 100;

export interface AddToListData {
  lists: Async<readonly ListSummary[]>;
  onOpen: () => void;
  onAdd: (list: ListSummary, item: NewItem) => Promise<AddResult>;
  onCreate: (name: string) => Promise<CreateResult>;
}

/**
 * What "Add to list" on a title's page needs (lists.md SL8): the user's lists, each saying whether
 * it holds the title, loaded each time the sheet opens; adding; and making a list. Null `userId`:
 * nobody signed in, and nothing is loaded.
 */
export function useAddToList(titleId: string, userId: string | null): AddToListData {
  const words = useWords();
  // Each opening loads again: a list may have changed in another tab, or by the last add.
  const [opened, setOpened] = useState(0);
  const lists = useAsync(
    userId && opened > 0 ? `add to list ${userId} ${titleId} ${opened}` : null,
    async (signal) => {
      const all: ListSummary[] = [];
      let cursor: string | undefined;
      do {
        const { data } = await listMyLists({ limit: PAGE, cursor, titleId, signal });
        all.push(...data.items);
        cursor = data.nextCursor ?? undefined;
      } while (cursor);
      return all;
    },
  );

  return {
    lists,
    onOpen: () => setOpened((count) => count + 1),
    async onAdd(list, { position, note }) {
      try {
        const item = await setListItem(list.id, titleId, {
          ...(position === undefined ? {} : { position }),
          note,
        });
        return { position: item.position };
      } catch (error) {
        const full =
          error instanceof ApiError &&
          error.status === 422 &&
          (error.problem?.detail ?? '').startsWith('A list can have at most');
        return {
          error: full
            ? words.lists.add.full
            : errorMessage(
                error,
                { tooMany: words.lists.tooMany, other: words.lists.add.failed },
                words,
              ),
        };
      }
    },
    async onCreate(name) {
      try {
        return { list: await createList({ name }) };
      } catch (error) {
        const detail = error instanceof ApiError ? (error.problem?.detail ?? '') : '';
        const { form } = words.lists;
        if (detail.startsWith('You can have at most')) return { error: form.tooManyLists };
        if (detail.startsWith('The name'))
          return { error: form.tooLong(formatNumber(MAX_LIST_NAME, words)) };
        return {
          error: errorMessage(
            error,
            { tooMany: words.lists.tooMany, other: form.saveFailed },
            words,
          ),
        };
      }
    },
  };
}
