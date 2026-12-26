import {
  deleteJson,
  getJsonInLanguage,
  patchJson,
  postJson,
  putJson,
  type InLanguage,
} from './client';
import type {
  List,
  ListInput,
  ListItem,
  ListItemInput,
  ListSummary,
  ListSummaryPage,
  ListUpdate,
  SharedList,
} from './types';

const lists = '/v1/me/lists';
const path = (listId: string) => `${lists}/${encodeURIComponent(listId)}`;
const itemPath = (listId: string, titleId: string) =>
  `${path(listId)}/items/${encodeURIComponent(titleId)}`;

/** A new list: `ListInput`, with the fields the API has defaults for left optional. */
export type NewList = Omit<ListInput, 'ranked' | 'visibility'> &
  Partial<Pick<ListInput, 'ranked' | 'visibility'>>;

export interface ListPageOptions {
  /** `nextCursor` of the page before. */
  cursor?: string;
  /** How many lists at most, up to 100; the API's default if left out. */
  limit?: number;
  /** A title to ask about: each list then says where it holds it (`contains`). */
  titleId?: string;
  signal?: AbortSignal;
}

/** One page of the user's lists, the last changed first (`listMyLists`). */
export function listMyLists({ cursor, limit, titleId, signal }: ListPageOptions = {}): Promise<
  InLanguage<ListSummaryPage>
> {
  return getJsonInLanguage<ListSummaryPage>(lists, { cursor, limit, titleId }, { signal });
}

/** Makes a new, empty, private list (`createList`). Throws ApiError 422 for a blank name or past 200. */
export function createList(input: NewList): Promise<ListSummary> {
  return postJson<ListSummary>(lists, input);
}

/**
 * One of the user's lists with all its titles in order (`getMyList`). Throws ApiError 404 for one
 * that isn't theirs.
 */
export function getMyList(listId: string, signal?: AbortSignal): Promise<InLanguage<List>> {
  return getJsonInLanguage<List>(path(listId), {}, { signal });
}

/** Changes what `change` says about the list and keeps the rest (`updateList`). */
export function updateList(listId: string, change: ListUpdate): Promise<ListSummary> {
  return patchJson<ListSummary>(path(listId), change);
}

/** Deletes the list; its titles stay in the library (`deleteList`). */
export function deleteList(listId: string): Promise<void> {
  return deleteJson(path(listId), undefined);
}

/**
 * Adds the title to the list, at the end or at `position`, or changes its place and note
 * (`setListItem`). Adding it again with `{}` changes nothing. Throws ApiError: 404 for an unknown
 * title, 422 for a 501st.
 */
export function setListItem(
  listId: string,
  titleId: string,
  input: ListItemInput,
): Promise<ListItem> {
  return putJson<ListItem>(itemPath(listId, titleId), input);
}

/** Takes the title out of the list; nothing if it isn't there (`removeListItem`). */
export function removeListItem(listId: string, titleId: string): Promise<void> {
  return deleteJson(itemPath(listId, titleId), undefined);
}

/**
 * A list shared by its link, for anyone, signed in or not (`getSharedList`), in the request's
 * language. Throws ApiError 404 for a link that doesn't work: unknown or turned off alike.
 */
export function getSharedList(
  token: string,
  signal?: AbortSignal,
): Promise<InLanguage<SharedList>> {
  return getJsonInLanguage<SharedList>(
    `/v1/shared-lists/${encodeURIComponent(token)}`,
    {},
    { signal },
  );
}
