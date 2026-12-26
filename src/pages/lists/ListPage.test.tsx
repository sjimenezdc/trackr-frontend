import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ApiError } from '../../api/client';
import { searchTitles } from '../../api/catalog';
import { getMyList, listMyLists, removeListItem, setListItem } from '../../api/lists';
import type { List, ListItem, SearchItem, Title } from '../../api/types';
import { createSessionStore, type SessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { ListPage } from './ListPage';

vi.mock('../../api/lists');
vi.mock('../../api/catalog');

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

    describe('ListPage, adding and moving (SL9)', () => {
      const found = (index: number): SearchItem => ({ ...aTitle(index), creators: [] });
      const puts = () =>
        vi.mocked(setListItem).mock.calls.map(([, titleId, input]) => [titleId, input]);
      /** The titles in Reorder's order, by their Move to. */
      const order = () =>
        screen
          .getAllByRole('combobox')
          .map((select) => select.getAttribute('aria-label')?.replace(/^Move (.*) to$/, '$1'));

      beforeEach(() => {
        vi.mocked(searchTitles).mockResolvedValue({
          data: [found(2), found(7), found(8), found(9)],
          language: 'en-US',
        });
        vi.mocked(setListItem).mockImplementation(async (_, titleId, input) => ({
          ...anItem(Number(titleId.slice(1))),
          position: input.position ?? 4,
          note: input.note ?? null,
        }));
      });

      describe('when three titles are added in a row from the search', () => {
        beforeEach(async () => {
          await open();
          await user.click(screen.getByRole('button', { name: 'Add' }));
          await user.type(screen.getByRole('searchbox'), 'title{Enter}');
          for (const [index, name] of ['Title 7', 'Title 8', 'Title 9'].entries()) {
            await user.click(await screen.findByRole('button', { name: `Add ${name}` }));
            // Added, it says its place: the next can be added.
            await within(screen.getByRole('dialog')).findByText(`In the list · #${index + 4}`);
          }
          await user.click(screen.getByRole('button', { name: 'Close' }));
        });

        it('should add each at the end, and show them after the others', () => {
          expect(puts()).toEqual([
            ['t7', {}],
            ['t8', {}],
            ['t9', {}],
          ]);
          expect(titles()).toEqual([
            '/title/t1',
            '/title/t2',
            '/title/t3',
            '/title/t7',
            '/title/t8',
            '/title/t9',
          ]);
        });
      });

      describe('when the search finds a title already in the list', () => {
        beforeEach(async () => {
          await open();
          await user.click(screen.getByRole('button', { name: 'Add' }));
          await user.type(screen.getByRole('searchbox'), 'title{Enter}');
          await screen.findByRole('button', { name: 'Add Title 7' });
        });

        it('should say its place, and not offer to add it', () => {
          expect(
            within(screen.getByRole('dialog')).getByText('In the list · #2'),
          ).toBeInTheDocument();
          expect(screen.queryByRole('button', { name: 'Add Title 2' })).not.toBeInTheDocument();
        });
      });

      describe('when a title is moved up', () => {
        beforeEach(async () => {
          await open();
          await user.click(screen.getByRole('button', { name: 'Reorder' }));
          await user.click(screen.getByRole('button', { name: 'Move Title 2 up' }));
          await screen.findByText('Moved to 1 of 3.');
        });

        it('should save its new place, show it there, and keep the focus on it', () => {
          expect(puts()).toEqual([['t2', { position: 1 }]]);
          expect(order()).toEqual(['Title 2', 'Title 1', 'Title 3']);
          expect(screen.getByRole('button', { name: 'Move Title 2 up' })).toHaveFocus();
        });
      });

      describe('when a title is moved to #1', () => {
        beforeEach(async () => {
          await open();
          await user.click(screen.getByRole('button', { name: 'Reorder' }));
          await user.selectOptions(screen.getByRole('combobox', { name: 'Move Title 3 to' }), '#1');
          await screen.findByText('Moved to 1 of 3.');
        });

        it('should save it first', () => {
          expect(puts()).toEqual([['t3', { position: 1 }]]);
          expect(order()).toEqual(['Title 3', 'Title 1', 'Title 2']);
        });
      });

      describe('when a move fails', () => {
        beforeEach(async () => {
          vi.mocked(setListItem).mockRejectedValue(new ApiError(500));
          await open();
          await user.click(screen.getByRole('button', { name: 'Reorder' }));
          await user.click(screen.getByRole('button', { name: 'Move Title 1 down' }));
          await screen.findByText('It couldn’t be moved. It’s back where it was.');
        });

        it('should put it back where it was', () => {
          expect(order()).toEqual(['Title 1', 'Title 2', 'Title 3']);
        });
      });

      describe('when a second move comes while the first saves', () => {
        beforeEach(async () => {
          vi.mocked(setListItem).mockReturnValue(new Promise(() => {}));
          await open();
          await user.click(screen.getByRole('button', { name: 'Reorder' }));
          await user.click(screen.getByRole('button', { name: 'Move Title 1 down' }));
          await user.click(screen.getByRole('button', { name: 'Move Title 3 up' }));
        });

        it('should wait: only the first is saved', () => {
          expect(puts()).toEqual([['t1', { position: 2 }]]);
        });
      });

      describe('when a note is written', () => {
        beforeEach(async () => {
          await open();
          await user.click(screen.getByRole('button', { name: 'More for Title 3' }));
          await user.click(screen.getByRole('button', { name: 'Add a note' }));
          await user.type(
            screen.getByRole('textbox', { name: 'Note for Title 3' }),
            'Last but not least',
          );
          await user.click(screen.getByRole('button', { name: 'Save' }));
        });

        it('should save it and show it', async () => {
          expect(puts()).toEqual([['t3', { note: 'Last but not least' }]]);
          expect(await screen.findByText('Last but not least')).toBeInTheDocument();
        });
      });
    });
  });
});
