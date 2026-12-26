import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ApiError } from '../../api/client';
import { createList, deleteList, getMyList, updateList } from '../../api/lists';
import type { List, ListItem, ListSummary, Title } from '../../api/types';
import { createSessionStore, type SessionStore } from '../../lib/session';
import { SessionContext } from '../../lib/sessionContext';
import { ListFormPage } from './ListFormPage';

vi.mock('../../api/lists');

describe('ListFormPage', () => {
  let user: ReturnType<typeof userEvent.setup>;
  let session: SessionStore;
  let router: ReturnType<typeof createMemoryRouter>;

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
    note: null,
    addedAt: '2026-12-01T10:00:00.000Z',
    title: aTitle(index),
    entry: null,
  });
  const summary = (more: Partial<ListSummary> = {}): ListSummary => ({
    id: 'l1',
    name: 'Best of 2025',
    description: 'The ones I keep telling people about.',
    ranked: false,
    visibility: 'link',
    shareToken: 'q3Vb0nW1x9yTz8LmRk2PfA',
    itemCount: 2,
    covers: [],
    coverTitleId: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...more,
  });
  const saved: List = { ...summary(), items: [anItem(1), anItem(2)] };
  const name = () => screen.getByRole('textbox', { name: 'Name' });
  const description = () => screen.getByRole('textbox', { name: /^Description/ });
  const problem = (status: number, detail: string) =>
    new ApiError(status, { type: 'about:blank', title: 'Error', status, detail });

  /** Opens `path`, coming from the page before it when there is one. */
  async function open(path: string, signedIn = true): Promise<void> {
    if (signedIn) session.signIn(person);
    router = createMemoryRouter(
      [
        { path: '/lists', element: <p>All lists</p> },
        { path: '/lists/new', element: <ListFormPage /> },
        { path: '/lists/:listId', element: <p>One list</p> },
        { path: '/lists/:listId/edit', element: <ListFormPage /> },
      ],
      { initialEntries: path.endsWith('/edit') ? ['/lists/l1', path] : [path], initialIndex: 1 },
    );
    render(
      <SessionContext value={{ store: session, signInOffered: true }}>
        <RouterProvider router={router} />
      </SessionContext>,
    );
    if (signedIn) await screen.findByRole('heading', { level: 1 });
  }

  afterEach(() => {
    window.history.replaceState(null, '');
  });

  beforeEach(() => {
    user = userEvent.setup();
    session = createSessionStore();
    vi.mocked(getMyList).mockResolvedValue({ data: saved, language: 'en-US' });
    vi.mocked(createList).mockResolvedValue(summary({ id: 'new1' }));
    vi.mocked(updateList).mockResolvedValue(summary());
    vi.mocked(deleteList).mockResolvedValue();
  });

  describe('ListFormPage', () => {
    describe('when a list is made', () => {
      beforeEach(async () => {
        await open('/lists/new');
        await user.type(name(), 'Comfort rewatches');
        await user.type(description(), 'For bad days.');
        await user.click(screen.getByRole('checkbox', { name: /^Ranked/ }));
        await user.click(screen.getByRole('radio', { name: /^Anyone with the link/ }));
        await user.click(screen.getByRole('button', { name: 'Create list' }));
      });

      it('should save it, and open it in the form’s place', () => {
        expect(createList).toHaveBeenCalledWith({
          name: 'Comfort rewatches',
          description: 'For bad days.',
          ranked: true,
          visibility: 'link',
        });
        expect(router.state.location.pathname).toBe('/lists/new1');
        expect(router.state.historyAction).toBe('REPLACE');
      });
    });

    describe('when a new list is opened', () => {
      beforeEach(async () => {
        await open('/lists/new');
      });

      it('should start private and not ranked, with no cover to choose', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'New list' })).toBeInTheDocument();
        expect(screen.getByRole('radio', { name: /^Only you/ })).toBeChecked();
        expect(screen.getByRole('checkbox', { name: /^Ranked/ })).not.toBeChecked();
        expect(screen.queryByRole('group', { name: 'Cover' })).not.toBeInTheDocument();
      });
    });

    describe('when a list is made without a name', () => {
      beforeEach(async () => {
        await open('/lists/new');
        await user.type(name(), '   ');
        await user.click(screen.getByRole('button', { name: 'Create list' }));
      });

      it('should say so under the name, without asking the API', () => {
        expect(name()).toHaveAccessibleDescription('A list needs a name.');
        expect(name()).toHaveAttribute('aria-invalid', 'true');
        expect(name()).toHaveFocus();
        expect(createList).not.toHaveBeenCalled();
      });
    });

    describe('when a name is near its limit', () => {
      beforeEach(async () => {
        await open('/lists/new');
        await user.type(name(), 'a'.repeat(70));
      });

      it('should count what is left', () => {
        expect(name()).toHaveAccessibleDescription('10 left');
      });
    });

    describe('when a name is past its limit', () => {
      beforeEach(async () => {
        await open('/lists/new');
        await user.type(name(), 'a'.repeat(81));
        await user.click(screen.getByRole('button', { name: 'Create list' }));
      });

      it('should count what is over and say the limit, without asking the API', () => {
        expect(name()).toHaveAccessibleDescription('1 too many Use at most 80 characters.');
        expect(createList).not.toHaveBeenCalled();
      });
    });

    describe('when a description is short', () => {
      beforeEach(async () => {
        await open('/lists/new');
        await user.type(description(), 'Short.');
      });

      it('should count nothing', () => {
        expect(description()).not.toHaveAccessibleDescription();
      });
    });

    describe('when the API finds the description too long', () => {
      beforeEach(async () => {
        vi.mocked(createList).mockRejectedValue(
          problem(422, 'The description must not exceed 1000 characters'),
        );
        await open('/lists/new');
        await user.type(name(), 'Comfort rewatches');
        await user.click(screen.getByRole('button', { name: 'Create list' }));
      });

      it('should say so under the description', () => {
        expect(description()).toHaveAccessibleDescription('Use at most 1000 characters.');
        expect(description()).toHaveFocus();
      });
    });

    describe('when the user has as many lists as there can be', () => {
      beforeEach(async () => {
        vi.mocked(createList).mockRejectedValue(problem(422, 'You can have at most 200 lists'));
        await open('/lists/new');
        await user.type(name(), 'One more');
        await user.click(screen.getByRole('button', { name: 'Create list' }));
      });

      it('should say so, staying on the form', () => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'You have as many lists as there can be. Delete one to make another.',
        );
        expect(router.state.location.pathname).toBe('/lists/new');
      });
    });

    describe('when saving fails', () => {
      beforeEach(async () => {
        vi.mocked(createList).mockRejectedValue(new ApiError(500));
        await open('/lists/new');
        await user.type(name(), 'One more');
        await user.click(screen.getByRole('button', { name: 'Create list' }));
      });

      it('should say so, keeping what was written', () => {
        expect(screen.getByRole('alert')).toHaveTextContent('It couldn’t be saved. Try again.');
        expect(name()).toHaveValue('One more');
      });
    });

    describe('when a list is opened to change', () => {
      beforeEach(async () => {
        await open('/lists/l1/edit');
      });

      it('should show what is saved, with its titles as covers to choose', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Edit list' })).toBeInTheDocument();
        expect(name()).toHaveValue('Best of 2025');
        expect(description()).toHaveValue('The ones I keep telling people about.');
        expect(screen.getByRole('radio', { name: /^Anyone with the link/ })).toBeChecked();
        expect(screen.getByRole('radio', { name: 'First covers' })).toBeChecked();
        expect(screen.getAllByRole('radio', { name: /^Title \d/ })).toHaveLength(2);
      });
    });

    describe('when a list is renamed and given a cover', () => {
      beforeEach(async () => {
        // The list was the page before, as React Router counts in the browser (see useGoBack).
        window.history.replaceState({ idx: 1 }, '');
        await open('/lists/l1/edit');
        await user.clear(name());
        await user.type(name(), 'Best of the year');
        await user.click(screen.getByRole('radio', { name: 'Title 2' }));
        await user.click(screen.getByRole('button', { name: 'Save' }));
      });

      it('should send only what changed, and go back to the list', () => {
        expect(updateList).toHaveBeenCalledWith('l1', {
          name: 'Best of the year',
          coverTitleId: 't2',
        });
        expect(router.state.location.pathname).toBe('/lists/l1');
        expect(router.state.historyAction).toBe('POP');
      });
    });

    describe('when nothing is changed', () => {
      beforeEach(async () => {
        await open('/lists/l1/edit');
        await user.click(screen.getByRole('button', { name: 'Save' }));
      });

      it('should go back without asking the API', () => {
        expect(updateList).not.toHaveBeenCalled();
        expect(router.state.location.pathname).toBe('/lists/l1');
      });
    });

    describe('when a shared list is made private', () => {
      beforeEach(async () => {
        await open('/lists/l1/edit');
        await user.click(screen.getByRole('radio', { name: /^Only you/ }));
      });

      it('should say the old link will stop working', () => {
        expect(screen.getByRole('status')).toHaveTextContent('The old link will stop working.');
      });
    });

    describe('when a shared list stays shared', () => {
      beforeEach(async () => {
        await open('/lists/l1/edit');
      });

      it('should say nothing about its link', () => {
        expect(screen.getByRole('status')).toHaveTextContent('');
      });
    });

    describe('when Delete list is pressed', () => {
      beforeEach(async () => {
        await open('/lists/l1/edit');
        await user.click(screen.getByRole('button', { name: 'Delete list' }));
      });

      it('should ask first, saying its titles stay', () => {
        expect(
          screen.getByRole('dialog', { name: 'Delete Best of 2025?' }),
        ).toHaveAccessibleDescription('Its titles stay in your library.');
        expect(deleteList).not.toHaveBeenCalled();
      });
    });

    describe('when deleting is cancelled', () => {
      beforeEach(async () => {
        await open('/lists/l1/edit');
        await user.click(screen.getByRole('button', { name: 'Delete list' }));
        await user.click(screen.getByRole('button', { name: 'Cancel' }));
      });

      it('should delete nothing', () => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(deleteList).not.toHaveBeenCalled();
      });
    });

    describe('when deleting is confirmed', () => {
      beforeEach(async () => {
        await open('/lists/l1/edit');
        await user.click(screen.getByRole('button', { name: 'Delete list' }));
        await user.click(screen.getByRole('button', { name: 'Delete' }));
      });

      it('should delete it and open all lists', () => {
        expect(deleteList).toHaveBeenCalledWith('l1');
        expect(router.state.location.pathname).toBe('/lists');
      });
    });

    describe('when deleting fails', () => {
      beforeEach(async () => {
        vi.mocked(deleteList).mockRejectedValue(new ApiError(500));
        await open('/lists/l1/edit');
        await user.click(screen.getByRole('button', { name: 'Delete list' }));
        await user.click(screen.getByRole('button', { name: 'Delete' }));
      });

      it('should say so in the question, staying', () => {
        expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent(
          'It couldn’t be deleted. Try again.',
        );
        expect(router.state.location.pathname).toBe('/lists/l1/edit');
      });
    });

    describe('when the list isn’t the user’s', () => {
      beforeEach(async () => {
        vi.mocked(getMyList).mockRejectedValue(new ApiError(404));
        await open('/lists/l1/edit');
      });

      it('should show the not-found page', () => {
        expect(
          screen.getByRole('heading', { level: 1, name: 'Page not found' }),
        ).toBeInTheDocument();
      });
    });

    describe('when nobody is signed in', () => {
      beforeEach(async () => {
        await open('/lists/new', false);
      });

      it('should offer to sign in', () => {
        expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
      });
    });
  });
});
