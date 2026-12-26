import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ApiError } from '../../api/client';
import { getMyList, listMyLists, removeListItem, setListItem } from '../../api/lists';
import type { List, ListItem, Title } from '../../api/types';
import { createSessionStore, type SessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { ListPage } from './ListPage';

vi.mock('../../api/lists');

describe('ListPage', () => {
  let user: ReturnType<typeof userEvent.setup>;
  let session: SessionStore;

  const person = { id: '1', name: 'Ana', picture: null, language: 'en-US' };
  const aTitle = (index: number): Title => ({
    id: `t${index}`,
    mediaType: 'movie',
    name: `Title ${index}`,
    originalName: null,
    year: 2000 + index,
    status: null,
    coverUrl: null,
    genres: [],
    score: null,
    completeness: 'basic',
    synopsis: null,
    externalIds: {},
    runtimeMinutes: null,
  });
  const anItem = (index: number): ListItem => ({
    position: index,
    note: index === 2 ? 'A note' : null,
    addedAt: '2026-12-01T10:00:00.000Z',
    title: aTitle(index),
    entry: null,
  });
  const aList = (items: ListItem[]): List => ({
    id: 'l1',
    name: 'Best of 2025',
    description: null,
    ranked: true,
    visibility: 'private',
    shareToken: null,
    itemCount: items.length,
    covers: items.map((item) => item.title),
    coverTitleId: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    items,
  });
  const titles = () =>
    screen.queryAllByRole('link', { name: /^Title \d/ }).map((link) => link.getAttribute('href'));

  async function open(signedIn = true): Promise<void> {
    if (signedIn) session.signIn(person);
    const router = createMemoryRouter([{ path: '/lists/:listId', element: <ListPage /> }], {
      initialEntries: ['/lists/l1'],
    });
    render(
      <SessionContext value={{ store: session, signInOffered: true }}>
        <RouterProvider router={router} />
      </SessionContext>,
    );
    if (signedIn) await screen.findByRole('heading', { level: 1 });
  }

  /** Opens the menu of the title named, and removes it. */
  async function remove(name: string): Promise<void> {
    await user.click(screen.getByRole('button', { name: `More for ${name}` }));
    await user.click(screen.getByRole('button', { name: 'Remove from list' }));
  }

  beforeEach(() => {
    user = userEvent.setup();
    session = createSessionStore();
    vi.mocked(getMyList).mockResolvedValue({
      data: aList([anItem(1), anItem(2), anItem(3)]),
      language: 'en-US',
    });
    vi.mocked(listMyLists).mockResolvedValue({
      data: { items: [aList([])], nextCursor: null },
      language: 'en-US',
    });
    vi.mocked(removeListItem).mockResolvedValue();
    vi.mocked(setListItem).mockResolvedValue(anItem(2));
  });

  describe('ListPage', () => {
    describe('when the list is the user’s', () => {
      beforeEach(async () => {
        await open();
      });

      it('should show its name and its titles in order, asked by its id', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Best of 2025' })).toBeInTheDocument();
        expect(titles()).toEqual(['/title/t1', '/title/t2', '/title/t3']);
        expect(vi.mocked(getMyList).mock.calls[0]?.[0]).toBe('l1');
      });
    });

    describe('when the list isn’t the user’s, or doesn’t exist', () => {
      beforeEach(async () => {
        vi.mocked(getMyList).mockRejectedValue(new ApiError(404));
        await open();
      });

      it('should show the not-found page', () => {
        expect(
          screen.getByRole('heading', { level: 1, name: 'Page not found' }),
        ).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', '/');
      });
    });

    describe('when the list can’t be loaded', () => {
      beforeEach(async () => {
        vi.mocked(getMyList).mockRejectedValueOnce(new ApiError(500));
        await open();
        await user.click(await screen.findByRole('button', { name: 'Try again' }));
      });

      it('should say so, and load it again on retry', async () => {
        expect(
          await screen.findByRole('heading', { level: 1, name: 'Best of 2025' }),
        ).toBeInTheDocument();
        expect(getMyList).toHaveBeenCalledTimes(2);
      });
    });

    describe('when the list is empty', () => {
      beforeEach(async () => {
        vi.mocked(getMyList).mockResolvedValue({ data: aList([]), language: 'en-US' });
        await open();
      });

      it('should say nothing is there yet', () => {
        expect(screen.getByText('Nothing here yet.')).toBeInTheDocument();
      });
    });

    describe('when nobody is signed in', () => {
      beforeEach(async () => {
        await open(false);
      });

      it('should offer to sign in, without asking for the list', () => {
        expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
        expect(getMyList).not.toHaveBeenCalled();
      });
    });

    describe('when a title is removed', () => {
      beforeEach(async () => {
        await open();
        await remove('Title 2');
        await screen.findByText('Removed Title 2.');
      });

      it('should take it out of the list, offering Undo', () => {
        expect(removeListItem).toHaveBeenCalledWith('l1', 't2');
        expect(titles()).toEqual(['/title/t1', '/title/t3']);
        expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus();
        expect(screen.getByText('2 titles')).toBeInTheDocument();
      });
    });

    describe('when a removal is undone', () => {
      beforeEach(async () => {
        await open();
        await remove('Title 2');
        await user.click(await screen.findByRole('button', { name: 'Undo' }));
      });

      it('should put it back where it was, with its note', async () => {
        await vi.waitFor(() => expect(titles()).toEqual(['/title/t1', '/title/t2', '/title/t3']));
        expect(setListItem).toHaveBeenCalledWith('l1', 't2', { position: 2, note: 'A note' });
        expect(screen.queryByText('Removed Title 2.')).not.toBeInTheDocument();
      });
    });

    describe('when a removal fails', () => {
      beforeEach(async () => {
        vi.mocked(removeListItem).mockRejectedValue(new ApiError(500));
        await open();
        await remove('Title 2');
      });

      it('should keep the title, and say so', async () => {
        expect(await screen.findByText('It couldn’t be removed. Try again.')).toBeInTheDocument();
        expect(titles()).toEqual(['/title/t1', '/title/t2', '/title/t3']);
      });
    });
  });
});
