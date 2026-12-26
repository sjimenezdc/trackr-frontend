import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { ListSummary } from '../../api/types';
import type { Async } from '../../lib/useAsync';
import { AddToList } from './AddToList';
import type { AddResult, CreateResult, NewItem } from './AddToListSheet';

describe('AddToList', () => {
  let user: ReturnType<typeof userEvent.setup>;
  let lists: Async<readonly ListSummary[]>;
  let onOpen: ReturnType<typeof vi.fn<() => void>>;
  let onAdd: ReturnType<typeof vi.fn<(list: ListSummary, item: NewItem) => Promise<AddResult>>>;
  let onCreate: ReturnType<typeof vi.fn<(name: string) => Promise<CreateResult>>>;

  const aList = (more: Partial<ListSummary>): ListSummary => ({
    id: 'l1',
    name: 'Best of 2025',
    description: null,
    ranked: true,
    visibility: 'private',
    shareToken: null,
    itemCount: 7,
    covers: [],
    coverTitleId: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    contains: null,
    ...more,
  });
  const ranked = aList({});
  const plain = aList({ id: 'l2', name: 'Comfort rewatches', ranked: false, itemCount: 2 });
  const holding = aList({ id: 'l3', name: 'Watch with Dad', contains: { position: 3 } });
  const sheet = () => screen.getByRole('dialog');

  function show(): void {
    render(
      <MemoryRouter>
        <AddToList
          name="Dune"
          language="en-US"
          lists={lists}
          onOpen={onOpen}
          onAdd={onAdd}
          onCreate={onCreate}
        />
      </MemoryRouter>,
    );
  }

  async function open(): Promise<void> {
    show();
    await user.click(screen.getByRole('button', { name: 'Add to list' }));
  }

  beforeEach(() => {
    user = userEvent.setup();
    lists = {
      status: 'success',
      data: [ranked, plain, holding],
      retry: vi.fn<() => void>(),
      refresh: vi.fn<() => void>(),
    };
    onOpen = vi.fn<() => void>();
    onAdd = vi.fn<(list: ListSummary, item: NewItem) => Promise<AddResult>>(async () => ({
      position: 8,
    }));
    onCreate = vi.fn<(name: string) => Promise<CreateResult>>(async (name) => ({
      list: aList({ id: 'new', name, ranked: false, itemCount: 0 }),
    }));
  });

  describe('AddToList', () => {
    describe('when it is opened', () => {
      beforeEach(async () => {
        await open();
      });

      it('should load the lists, and show them by name with what they hold', () => {
        expect(onOpen).toHaveBeenCalledOnce();
        expect(sheet()).toHaveAccessibleName('Add Dune to a list');
        expect(within(sheet()).getByRole('button', { name: /^Best of 2025/ })).toHaveTextContent(
          'Best of 2025Ranked · 7 titles',
        );
        expect(within(sheet()).getByRole('button', { name: /^Comfort/ })).toHaveTextContent(
          'Comfort rewatches2 titles',
        );
      });
    });

    describe('when a list already holds the title', () => {
      beforeEach(async () => {
        await open();
      });

      it('should say where, and not offer it', () => {
        expect(within(sheet()).getByText('Already in this list · #3')).toBeInTheDocument();
        expect(
          within(sheet()).queryByRole('button', { name: /^Watch with Dad/ }),
        ).not.toBeInTheDocument();
      });
    });

    describe('when the lists are loading', () => {
      beforeEach(async () => {
        lists = { status: 'loading', retry: vi.fn<() => void>(), refresh: vi.fn<() => void>() };
        await open();
      });

      it('should show their places', () => {
        expect(within(sheet()).getByTestId('add-lists-skeleton')).toHaveAttribute(
          'aria-busy',
          'true',
        );
      });
    });

    describe('when the lists can’t be loaded', () => {
      beforeEach(async () => {
        lists = {
          status: 'error',
          error: new Error('down'),
          retry: vi.fn<() => void>(),
          refresh: vi.fn<() => void>(),
        };
        await open();
        await user.click(within(sheet()).getByRole('button', { name: 'Try again' }));
      });

      it('should say so, and try again', () => {
        expect(within(sheet()).getByRole('alert')).toHaveTextContent(
          'Your lists couldn’t be loaded.',
        );
        expect(lists.retry).toHaveBeenCalledOnce();
      });
    });

    describe('when a ranked list is picked', () => {
      beforeEach(async () => {
        await open();
        await user.click(within(sheet()).getByRole('button', { name: /^Best of 2025/ }));
      });

      it('should ask the place, at the end unless chosen, and a note', () => {
        expect(sheet()).toHaveAccessibleName('Add to Best of 2025');
        expect(within(sheet()).getAllByRole('radio')).toEqual(
          ['#1', '#2', '#3', '#4', '#5', 'Another place', 'At the end'].map((name) =>
            within(sheet()).getByRole('radio', { name }),
          ),
        );
        expect(within(sheet()).getByRole('radio', { name: 'At the end' })).toBeChecked();
        expect(within(sheet()).getByRole('textbox', { name: /^Note/ })).toBeInTheDocument();
      });
    });

    describe('when a list that isn’t ranked is picked', () => {
      beforeEach(async () => {
        await open();
        await user.click(within(sheet()).getByRole('button', { name: /^Comfort/ }));
      });

      it('should ask only the note', () => {
        expect(within(sheet()).queryByRole('radio')).not.toBeInTheDocument();
        expect(within(sheet()).getByRole('textbox', { name: /^Note/ })).toBeInTheDocument();
      });
    });

    describe('when the title is added as #1 with a note', () => {
      beforeEach(async () => {
        onAdd.mockResolvedValue({ position: 1 });
        await open();
        await user.click(within(sheet()).getByRole('button', { name: /^Best of 2025/ }));
        await user.click(within(sheet()).getByRole('radio', { name: '#1' }));
        await user.type(within(sheet()).getByRole('textbox', { name: /^Note/ }), '  The best.  ');
        await user.click(within(sheet()).getByRole('button', { name: 'Add' }));
      });

      it('should add it there, close, and say where with Open list', () => {
        expect(onAdd).toHaveBeenCalledWith(ranked, { position: 1, note: 'The best.' });
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('Added to Best of 2025 as #1.');
        expect(screen.getByRole('link', { name: 'Open list' })).toHaveAttribute(
          'href',
          '/lists/l1',
        );
        expect(screen.getByRole('button', { name: 'Add to list' })).toHaveFocus();
      });
    });

    describe('when another place is chosen by number', () => {
      beforeEach(async () => {
        await open();
        await user.click(within(sheet()).getByRole('button', { name: /^Best of 2025/ }));
        await user.click(within(sheet()).getByRole('radio', { name: 'Another place' }));
        await user.type(within(sheet()).getByRole('spinbutton', { name: 'Place number' }), '7');
        await user.click(within(sheet()).getByRole('button', { name: 'Add' }));
      });

      it('should add it at that place, without a note', () => {
        expect(onAdd).toHaveBeenCalledWith(ranked, { position: 7, note: null });
      });
    });

    describe('when it is added at the end of a list that isn’t ranked', () => {
      beforeEach(async () => {
        onAdd.mockResolvedValue({ position: 3 });
        await open();
        await user.click(within(sheet()).getByRole('button', { name: /^Comfort/ }));
        await user.click(within(sheet()).getByRole('button', { name: 'Add' }));
      });

      it('should add it at the end, and say so without a place', () => {
        expect(onAdd).toHaveBeenCalledWith(plain, { position: undefined, note: null });
        expect(screen.getByRole('status')).toHaveTextContent('Added to Comfort rewatches.');
      });
    });

    describe('when adding fails', () => {
      beforeEach(async () => {
        onAdd.mockResolvedValue({ error: 'It couldn’t be added. Try again.' });
        await open();
        await user.click(within(sheet()).getByRole('button', { name: /^Comfort/ }));
        await user.click(within(sheet()).getByRole('button', { name: 'Add' }));
      });

      it('should stay open, saying so', () => {
        expect(within(sheet()).getByRole('alert')).toHaveTextContent(
          'It couldn’t be added. Try again.',
        );
        expect(screen.getByRole('status')).toHaveTextContent('');
      });
    });

    describe('when a new list is made in the sheet', () => {
      beforeEach(async () => {
        await open();
        await user.click(within(sheet()).getByRole('button', { name: 'New list' }));
        await user.type(
          within(sheet()).getByRole('textbox', { name: 'Name of the new list' }),
          'Desert planets',
        );
        await user.click(within(sheet()).getByRole('button', { name: 'Create list' }));
      });

      it('should make it, then ask the note to add the title to it', () => {
        expect(onCreate).toHaveBeenCalledWith('Desert planets');
        expect(sheet()).toHaveAccessibleName('Add to Desert planets');
      });
    });

    describe('when a new list has no name', () => {
      beforeEach(async () => {
        await open();
        await user.click(within(sheet()).getByRole('button', { name: 'New list' }));
        await user.click(within(sheet()).getByRole('button', { name: 'Create list' }));
      });

      it('should say it needs one, without making it', () => {
        expect(
          within(sheet()).getByRole('textbox', { name: 'Name of the new list' }),
        ).toHaveAccessibleDescription('A list needs a name.');
        expect(onCreate).not.toHaveBeenCalled();
      });
    });

    describe('when the sheet is closed', () => {
      beforeEach(async () => {
        await open();
        await user.click(within(sheet()).getByRole('button', { name: 'Close' }));
      });

      it('should give the focus back to the button, adding nothing', () => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Add to list' })).toHaveFocus();
        expect(onAdd).not.toHaveBeenCalled();
      });
    });
  });
});
