import { randomUUID } from 'node:crypto';
import type { Route } from '@playwright/test';
import type {
  LibraryEntry,
  List,
  ListInput,
  ListItemInput,
  ListSummary,
  ListUpdate,
  SharedList,
  Title,
} from '../src/api/types';
import { randomBytes } from 'node:crypto';

/** A title of a list as the fake keeps it. */
export interface StoredListItem {
  title: Title;
  note: string | null;
  addedAt: string;
}

/** A list as the fake keeps it: the summary's fields, and its titles in order. */
export interface StoredList extends Omit<ListSummary, 'itemCount' | 'covers' | 'contains'> {
  items: StoredListItem[];
}

/** What the list endpoints answer from (`/v1/me/lists`, lists.md SL2 and SL3). */
export interface FakeLists {
  /** The user's lists, in no particular order: answers put the last changed first. */
  lists: StoredList[];
}

/** What the rest of the fake API knows: the catalogue, the user's library and their name. */
export interface ListWorld {
  /** The user's name, as the account has it. */
  ownerName: string | null;
  /** The title of this id, or undefined if there is none. */
  title: (titleId: string) => Title | undefined;
  /** The user's entry for the title, or undefined if it isn't in their library. */
  entry: (titleId: string) => LibraryEntry | undefined;
}

const MAX_ITEMS = 500;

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
    items: titles.map((title) => ({ title, note: null, addedAt: at })),
  };
}

/** As the API's `ListSummary`: the cover title alone, or the first four. */
export function summaryOf({ items, ...list }: StoredList): ListSummary {
  const titles = items.map(({ title }) => title);
  const cover = titles.find((title) => title.id === list.coverTitleId);
  return { ...list, itemCount: titles.length, covers: cover ? [cover] : titles.slice(0, 4) };
}

/** As the API's `List`: the summary and every title, with the user's status and rating. */
export function listOf(list: StoredList, world: ListWorld): List {
  return { ...summaryOf(list), items: list.items.map((_, index) => itemOf(list, index, world)) };
}

function itemOf(list: StoredList, index: number, world: ListWorld) {
  const { title, note, addedAt } = list.items[index]!;
  const entry = world.entry(title.id);
  return {
    position: index + 1,
    note,
    addedAt,
    title,
    entry: entry ? { status: entry.status, rating: entry.rating } : null,
  };
}

/** As the API's `SharedList`: no id, token or entries, and the owner's first name only. */
export function sharedOf(list: StoredList, ownerName: string | null): SharedList {
  const { name, description, ranked, itemCount, covers, updatedAt } = summaryOf(list);
  return {
    name,
    description,
    ranked,
    itemCount,
    covers,
    updatedAt,
    owner: { firstName: ownerName?.trim().split(/\s+/)[0] || null },
    items: list.items.map(({ title, note, addedAt }, index) => ({
      position: index + 1,
      note,
      addedAt,
      title,
    })),
  };
}

/**
 * Answers `getSharedList` as the API does, for anyone; false if the path isn't it. An unknown or
 * turned-off token is a 404.
 */
export async function answerSharedList(
  route: Route,
  pathname: string,
  state: FakeLists,
  ownerName: string | null,
): Promise<boolean> {
  const match = /^\/v1\/shared-lists\/([^/]+)$/.exec(pathname);
  if (!match) return false;
  const list = state.lists.find(({ shareToken }) => shareToken !== null && shareToken === match[1]);
  await (list
    ? route.fulfill({
        json: sharedOf(list, ownerName),
        headers: { 'content-language': 'en-US', 'cache-control': 'private, no-store' },
      })
    : route.fulfill({
        status: 404,
        contentType: 'application/problem+json',
        body: JSON.stringify({ type: 'about:blank', title: 'Not found', status: 404 }),
      }));
  return true;
}

/** A link's token, as the API makes them. */
const newShareToken = () => randomBytes(16).toString('base64url');

/** Gives the list a link if it should have one and has none, or takes it away (D4). */
function share(list: StoredList, visibility: 'private' | 'link' | undefined) {
  if (visibility === 'link' && list.shareToken === null) list.shareToken = newShareToken();
  if (visibility === 'private') list.shareToken = null;
  list.visibility = list.shareToken === null ? 'private' : 'link';
}

/**
 * Answers the list operations as the API does, for a signed-in user; false if the path isn't
 * one of them. Paging answers everything in one page.
 */
export async function answerLists(
  route: Route,
  pathname: string,
  state: FakeLists,
  world: ListWorld,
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
  const trimmed = (text: string | null | undefined) => text?.trim() || null;

  if (pathname === '/v1/me/lists') {
    if (method === 'POST') {
      const input = request.postDataJSON() as ListInput;
      if (input.name.trim() === '') return problem(422, 'A list needs a name').then(() => true);
      const list: StoredList = {
        ...storedList(input.name.trim(), [], now()),
        description: trimmed(input.description),
        ranked: input.ranked ?? false,
      };
      share(list, input.visibility);
      state.lists.push(list);
      await json(summaryOf(list), 201);
      return true;
    }
    const titleId = new URL(request.url()).searchParams.get('titleId');
    const items = [...state.lists]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((list) => {
        if (titleId === null) return summaryOf(list);
        const index = list.items.findIndex(({ title }) => title.id === titleId);
        return { ...summaryOf(list), contains: index < 0 ? null : { position: index + 1 } };
      });
    await json({ items, nextCursor: null });
    return true;
  }

  const match = /^\/v1\/me\/lists\/([^/]+)(?:\/items\/([^/]+))?$/.exec(pathname);
  if (!match) return false;
  const list = state.lists.find(({ id }) => id === match[1]);
  if (!list) {
    await problem(404, 'List not found');
    return true;
  }
  const titleId = match[2];

  if (titleId !== undefined) {
    const index = list.items.findIndex(({ title }) => title.id === titleId);
    if (method === 'DELETE') {
      if (index >= 0) {
        list.items.splice(index, 1);
        if (list.coverTitleId === titleId) list.coverTitleId = null;
        list.updatedAt = now();
      }
      await route.fulfill({ status: 204 });
      return true;
    }
    const input = request.postDataJSON() as ListItemInput;
    const title = world.title(titleId);
    if (!title) return problem(404, 'Title not found').then(() => true);
    if (index < 0 && list.items.length >= MAX_ITEMS) {
      return problem(422, 'A list can have at most 500 titles').then(() => true);
    }
    const existing = index < 0 ? undefined : list.items[index];
    const item: StoredListItem = existing ?? { title, note: null, addedAt: now() };
    const note = input.note === undefined ? item.note : trimmed(input.note);
    const others = list.items.filter((each) => each !== item);
    const at = Math.min(
      (input.position ?? (existing ? index + 1 : others.length + 1)) - 1,
      others.length,
    );
    if (!existing || at !== index || note !== item.note) {
      item.note = note;
      others.splice(at, 0, item);
      list.items = others;
      list.updatedAt = now();
    }
    await json(itemOf(list, list.items.indexOf(item), world));
    return true;
  }

  if (method === 'DELETE') {
    state.lists = state.lists.filter(({ id }) => id !== list.id);
    await route.fulfill({ status: 204 });
  } else if (method === 'PATCH') {
    const change = request.postDataJSON() as ListUpdate;
    if (change.name !== undefined && change.name.trim() === '') {
      await problem(422, 'A list needs a name');
    } else if (
      change.coverTitleId &&
      !list.items.some(({ title }) => title.id === change.coverTitleId)
    ) {
      await problem(422, 'The cover must be a title in the list');
    } else {
      Object.assign(list, {
        ...(change.name !== undefined && { name: change.name.trim() }),
        ...(change.description !== undefined && { description: trimmed(change.description) }),
        ...(change.ranked !== undefined && { ranked: change.ranked }),
        ...(change.coverTitleId !== undefined && { coverTitleId: change.coverTitleId }),
        updatedAt: now(),
      });
      share(list, change.visibility);
      await json(summaryOf(list));
    }
  } else {
    await json(listOf(list, world));
  }
  return true;
}
