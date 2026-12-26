import { randomUUID } from 'node:crypto';
import type { Route } from '@playwright/test';
import type { ListInput, ListSummary, ListUpdate, Title } from '../src/api/types';

/** A list as the fake keeps it: the summary's fields, and its titles in order. */
export interface StoredList extends Omit<ListSummary, 'itemCount' | 'covers'> {
  titles: Title[];
}

/** What the list endpoints answer from (`/v1/me/lists`, lists.md SL2). */
export interface FakeLists {
  /** The user's lists, in no particular order: answers put the last changed first. */
  lists: StoredList[];
}

export function fakeLists(): FakeLists {
  return { lists: [] };
}

/** A list made before the test, with these titles. */
export function storedList(
  name: string,
  titles: Title[] = [],
  at = '2026-12-01T10:00:00.000Z',
): StoredList {
  return {
    id: randomUUID(),
    name,
    description: null,
    ranked: false,
    visibility: 'private',
    shareToken: null,
    coverTitleId: null,
    createdAt: at,
    updatedAt: at,
    titles,
  };
}

/** As the API's `ListSummary`: the cover title alone, or the first four. */
export function summaryOf({ titles, ...list }: StoredList): ListSummary {
  const cover = titles.find((title) => title.id === list.coverTitleId);
  return { ...list, itemCount: titles.length, covers: cover ? [cover] : titles.slice(0, 4) };
}

/**
 * Answers the list operations as the API does, for a signed-in user; false if the path isn't
 * one of them. Paging answers everything in one page.
 */
export async function answerLists(
  route: Route,
  pathname: string,
  state: FakeLists,
): Promise<boolean> {
  const request = route.request();
  const method = request.method();
  const json = (body: unknown, status = 200) =>
    route.fulfill({ status, json: body, headers: { 'content-language': 'en-US' } });
  const problem = (status: number, title: string) =>
    route.fulfill({
      status,
      contentType: 'application/problem+json',
      body: JSON.stringify({ type: 'about:blank', title, status }),
    });
  const now = () => new Date().toISOString();

  if (pathname === '/v1/me/lists') {
    if (method === 'POST') {
      const input = request.postDataJSON() as ListInput;
      if (input.name.trim() === '') return problem(422, 'A list needs a name').then(() => true);
      const list: StoredList = {
        ...storedList(input.name.trim(), [], now()),
        description: input.description?.trim() || null,
        ranked: input.ranked ?? false,
      };
      state.lists.push(list);
      await json(summaryOf(list), 201);
      return true;
    }
    const items = [...state.lists]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(summaryOf);
    await json({ items, nextCursor: null });
    return true;
  }

  const match = /^\/v1\/me\/lists\/([^/]+)$/.exec(pathname);
  if (!match) return false;
  const list = state.lists.find(({ id }) => id === match[1]);
  if (!list) {
    await problem(404, 'List not found');
    return true;
  }
  if (method === 'DELETE') {
    state.lists = state.lists.filter(({ id }) => id !== list.id);
    await route.fulfill({ status: 204 });
  } else if (method === 'PATCH') {
    const change = request.postDataJSON() as ListUpdate;
    if (change.name !== undefined && change.name.trim() === '') {
      await problem(422, 'A list needs a name');
    } else if (change.coverTitleId && !list.titles.some(({ id }) => id === change.coverTitleId)) {
      await problem(422, 'The cover must be a title in the list');
    } else {
      Object.assign(list, {
        ...(change.name !== undefined && { name: change.name.trim() }),
        ...(change.description !== undefined && {
          description: change.description?.trim() || null,
        }),
        ...(change.ranked !== undefined && { ranked: change.ranked }),
        ...(change.coverTitleId !== undefined && { coverTitleId: change.coverTitleId }),
        updatedAt: now(),
      });
      await json(summaryOf(list));
    }
  } else {
    await json(summaryOf(list));
  }
  return true;
}
