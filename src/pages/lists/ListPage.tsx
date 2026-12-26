import { useState } from 'react';
import { useParams } from 'react-router';
import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/errorMessage';
import { getMyList, listMyLists, removeListItem, setListItem } from '../../api/lists';
import type { List, ListItem } from '../../api/types';
import { ListHero, ListHeroSkeleton } from '../../features/lists/ListHero';
import { ListItems, ListItemsSkeleton, ListNotice } from '../../features/lists/ListItems';
import { ListRail } from '../../features/lists/ListRail';
import { ListNotFound, ListsSignedOut } from '../../features/lists/ListStates';
import { formatNumber } from '../../lib/format';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';
import { useMarks } from '../../lib/useMarks';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { PageTitle } from '../../ui/PageTitle';
import styles from './ListPage.module.css';
import { ListSearchSheet } from './ListSearchSheet';

/** How many of the user's lists the rail shows before "See all". */
const RAIL_LISTS = 20;

/** `/lists/:listId`: one of the user's own lists (lists.md SL6). */
export function ListPage() {
  const { listId = '' } = useParams();
  const { session, signInOffered } = useCurrentSession();

  if (session.status === 'unknown') {
    return <Skeleton />;
  }
  if (session.status !== 'signedIn') {
    return <ListsSignedOut signInOffered={signInOffered} />;
  }
  return <OneList key={listId} userId={session.user.id} listId={listId} />;
}

function OneList({ userId, listId }: { userId: string; listId: string }) {
  const words = useWords();
  const { manage } = words.lists;
  const list = useAsync(`list ${userId} ${listId}`, (signal) => getMyList(listId, signal));
  // Another user's lists never show: the key is the user.
  const rail = useAsync(`rail ${userId}`, (signal) => listMyLists({ limit: RAIL_LISTS, signal }));
  const marks = useMarks(`${userId} ${listId}`);
  const loaded = list.status === 'success' ? list.data.data : null;
  // The titles as they are here: added, moved and noted at once, each change then saved.
  // Starts again from what is loaded, whenever that is loaded again.
  const [local, setLocal] = useState<{ source: List | null; items: readonly ListItem[] }>({
    source: null,
    items: [],
  });
  if (loaded && local.source !== loaded) setLocal({ source: loaded, items: loaded.items });
  const all = loaded && local.source === loaded ? local.items : (loaded?.items ?? []);
  const [adding, setAdding] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [moving, setMoving] = useState<string | null>(null);
  const [moveNotice, setMoveNotice] = useState('');

  if (list.status === 'error') {
    // Another user's list is a 404, as one that doesn't exist (lists.md D19).
    if (isNotFound(list.error)) return <ListNotFound />;
    return (
      <>
        <PageTitle>{words.lists.title}</PageTitle>
        <ErrorState onRetry={list.retry}>
          {errorMessage(
            list.error,
            { tooMany: words.lists.tooMany, other: words.lists.listFailed },
            words,
          )}
        </ErrorState>
      </>
    );
  }
  if (list.status !== 'success') {
    return <Skeleton />;
  }

  const { data, language } = list.data;
  const items = all.filter((item) => !marks.hidden.has(item.title.id));
  const update = (change: (items: readonly ListItem[]) => readonly ListItem[]) =>
    setLocal((local) => ({ ...local, items: change(local.items) }));

  const remove = (item: ListItem) => {
    // Its place now, among those still shown, is where Undo puts it back.
    const position = items.indexOf(item) + 1;
    marks.mark(item.title.id, item.title.name, async () => {
      await removeListItem(listId, item.title.id);
      return async () => {
        await setListItem(listId, item.title.id, { position, note: item.note });
        // Anything moved since is as the list now says.
        list.refresh();
      };
    });
  };
  const saveNote = async (item: ListItem, note: string | null): Promise<boolean> => {
    try {
      const saved = await setListItem(listId, item.title.id, { note });
      update((items) =>
        items.map((each) =>
          each.title.id === item.title.id ? { ...each, note: saved.note } : each,
        ),
      );
      return true;
    } catch {
      return false;
    }
  };
  // One at a time (lists.md SL9): the others wait. Moved here at once; back if it can't be saved.
  const move = async (item: ListItem, to: number) => {
    if (moving !== null) return;
    const before = all;
    const others = items.filter((each) => each !== item);
    const moved = [...others.slice(0, to - 1), item, ...others.slice(to - 1)];
    // What was removed here and not put back stays out, at the end, as the list has it no more.
    update(() => [...moved, ...all.filter((each) => marks.hidden.has(each.title.id))]);
    setMoving(item.title.id);
    setMoveNotice('');
    try {
      await setListItem(listId, item.title.id, { position: to });
      setMoveNotice(manage.moved(formatNumber(to, words), formatNumber(moved.length, words)));
    } catch {
      update(() => before);
      setMoveNotice(manage.moveFailed);
    } finally {
      setMoving(null);
    }
  };
  const added = (item: ListItem) =>
    update((items) =>
      items.some((each) => each.title.id === item.title.id) ? items : [...items, item],
    );

  return (
    <div className={styles.split}>
      <div className={styles.rail}>
        {rail.status === 'success' && (
          <ListRail
            lists={rail.data.data.items}
            currentId={listId}
            hasMore={rail.data.data.nextCursor !== null}
          />
        )}
      </div>
      <div className={styles.main}>
        <ListHero
          list={data}
          itemCount={items.length}
          onAdd={reordering ? undefined : () => setAdding(true)}
          reordering={reordering}
          onReorder={
            items.length > 1
              ? () => {
                  setReordering((on) => !on);
                  setMoveNotice('');
                }
              : undefined
          }
        />
        <ListNotice notice={marks.notice} onUndo={marks.undo} />
        <p className={reordering ? styles.moveNotice : 'visually-hidden'} role="status">
          {moveNotice}
        </p>
        {items.length === 0 ? (
          <EmptyState
            action={
              <button
                type="button"
                className={button.button}
                aria-haspopup="dialog"
                onClick={() => setAdding(true)}
              >
                {manage.add}
              </button>
            }
          >
            {words.lists.emptyList}
          </EmptyState>
        ) : (
          <ListItems
            items={items}
            ranked={data.ranked}
            language={language}
            removing={marks.saving}
            onRemove={remove}
            onSaveNote={saveNote}
            reordering={reordering && items.length > 1}
            moving={moving}
            onMove={(item, to) => void move(item, to)}
          />
        )}
      </div>
      {adding && (
        <ListSearchSheet
          listId={listId}
          listName={data.name}
          items={items}
          onAdded={added}
          onClose={() => setAdding(false)}
        />
      )}
    </div>
  );
}

function Skeleton() {
  return (
    <div data-testid="list-skeleton" aria-busy="true">
      <ListHeroSkeleton />
      <ListItemsSkeleton />
    </div>
  );
}

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 400);
}
