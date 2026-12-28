import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { ListItem, Title } from '../../api/types';
import { ListItems, ListNotice } from './ListItems';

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
const anItem = (index: number, more: Partial<ListItem> = {}): ListItem => ({
  position: index,
  note: null,
  addedAt: '2026-12-01T10:00:00.000Z',
  title: aTitle(index),
  entry: null,
  ...more,
});

describe('ListItems', () => {
  let user: ReturnType<typeof userEvent.setup>;
  let onRemove: ReturnType<typeof vi.fn<(item: ListItem) => void>>;
  let onSaveNote: ReturnType<
    typeof vi.fn<(item: ListItem, note: string | null) => Promise<boolean>>
  >;
  const items = [
    anItem(1, {
      note: 'The best of the year.',
      entry: { status: 'completed', rating: { value: 9, parts: {} } },
    }),
    anItem(2, { entry: { status: 'planned', rating: null } }),
    anItem(3),
  ];
  const cards = () => screen.getAllByRole('listitem');

  function show(ranked: boolean, removing: string | null = null): void {
    render(
      <MemoryRouter>
        <ListItems
          items={items}
          ranked={ranked}
          language="en-US"
          removing={removing}
          onRemove={onRemove}
          onSaveNote={onSaveNote}
        />
      </MemoryRouter>,
    );
  }

  beforeEach(() => {
    user = userEvent.setup();
    onRemove = vi.fn<(item: ListItem) => void>();
    onSaveNote = vi.fn<(item: ListItem, note: string | null) => Promise<boolean>>(async () => true);
  });

  describe('ListItems', () => {
    describe('when the list is ranked', () => {
      beforeEach(() => {
        show(true);
      });

      it('should number the titles in order, the first one large', () => {
        expect(screen.getByRole('list').tagName).toBe('OL');
        expect(screen.getByRole('list')).toHaveAttribute('data-ranked');
        expect(cards().map((card) => card.textContent?.match(/^\d+/)?.[0])).toEqual([
          '1',
          '2',
          '3',
        ]);
      });
    });

    describe('when the list isn’t ranked', () => {
      beforeEach(() => {
        show(false);
      });

      it('should show no numbers and no title large', () => {
        expect(screen.getByRole('list').tagName).toBe('UL');
        expect(screen.getByRole('list')).not.toHaveAttribute('data-ranked');
        expect(cards().map((card) => card.textContent?.match(/^\d+/))).toEqual([null, null, null]);
      });
    });

    describe('when a title has a note, a status and a rating', () => {
      beforeEach(() => {
        show(false);
      });

      it('should link to the title with all of them', () => {
        expect(screen.getByRole('link', { name: /^Title 1/ })).toHaveAttribute('href', '/title/t1');
        expect(screen.getByRole('link', { name: /^Title 1/ })).toHaveTextContent(
          /4,5 stars.*Film · 2001.*Completed.*The best of the year\./,
        );
      });
    });

    describe('when a title has no status in the library', () => {
      beforeEach(() => {
        show(false);
      });

      it('should show no status and no stars', () => {
        expect(screen.getByRole('link', { name: /^Title 3/ })).toHaveTextContent(
          /Title 3 Film · 2003$/,
        );
      });
    });

    describe('when a title’s menu is opened', () => {
      beforeEach(async () => {
        show(false);
        await user.click(screen.getByRole('button', { name: 'More for Title 2' }));
      });

      it('should show it in a dialog named after the title', () => {
        expect(screen.getByRole('dialog', { name: 'Title 2' })).toBeInTheDocument();
      });
    });

    describe('when a title is removed from its menu', () => {
      beforeEach(async () => {
        show(false);
        await user.click(screen.getByRole('button', { name: 'More for Title 2' }));
        await user.click(screen.getByRole('button', { name: 'Remove from list' }));
      });

      it('should say which, and close the menu', () => {
        expect(onRemove).toHaveBeenCalledWith(items[1]);
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });
    });

    describe('when a title’s menu is cancelled', () => {
      beforeEach(async () => {
        show(false);
        await user.click(screen.getByRole('button', { name: 'More for Title 2' }));
        await user.click(screen.getByRole('button', { name: 'Cancel' }));
      });

      it('should close it, removing nothing', () => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(onRemove).not.toHaveBeenCalled();
      });
    });

    describe('when a title is being removed', () => {
      beforeEach(async () => {
        show(false, 't1');
        await user.click(screen.getByRole('button', { name: 'More for Title 2' }));
      });

      it('should let no other be removed meanwhile', () => {
        expect(screen.getByRole('button', { name: 'Remove from list' })).toBeDisabled();
      });
    });
  });

  describe('ListItems, reordering', () => {
    let onMove: ReturnType<typeof vi.fn<(item: ListItem, to: number) => void>>;

    function reorder(moving: string | null = null, shown: ListItem[] = items): void {
      render(
        <MemoryRouter>
          <ListItems
            items={shown}
            ranked
            language="en-US"
            removing={null}
            onRemove={onRemove}
            onSaveNote={onSaveNote}
            reordering
            moving={moving}
            onMove={onMove}
          />
        </MemoryRouter>,
      );
    }

    beforeEach(() => {
      onMove = vi.fn<(item: ListItem, to: number) => void>();
    });

    describe('when it is on', () => {
      beforeEach(() => {
        reorder();
      });

      it('should offer Move up, Move down and Move to for each title, and no links', () => {
        expect(screen.getAllByRole('button', { name: /^Move Title \d (up|down)$/ })).toHaveLength(
          6,
        );
        expect(screen.getAllByRole('combobox', { name: /^Move Title \d to$/ })).toHaveLength(3);
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
      });
    });

    describe('when a title is moved up', () => {
      beforeEach(async () => {
        reorder();
        await user.click(screen.getByRole('button', { name: 'Move Title 2 up' }));
      });

      it('should move it one place up', () => {
        expect(onMove).toHaveBeenCalledWith(items[1], 1);
      });
    });

    describe('when the first title is moved up', () => {
      beforeEach(async () => {
        reorder();
        await user.click(screen.getByRole('button', { name: 'Move Title 1 up' }));
      });

      it('should do nothing, the button still in reach', () => {
        expect(screen.getByRole('button', { name: 'Move Title 1 up' })).toHaveAttribute(
          'aria-disabled',
          'true',
        );
        expect(onMove).not.toHaveBeenCalled();
      });
    });

    describe('when a title is moved to #1', () => {
      beforeEach(async () => {
        reorder();
        await user.selectOptions(screen.getByRole('combobox', { name: 'Move Title 3 to' }), '#1');
      });

      it('should move it there', () => {
        expect(onMove).toHaveBeenCalledWith(items[2], 1);
      });
    });

    describe('when a long list is reordered', () => {
      const long = Array.from({ length: 101 }, (_, index) => anItem(index + 1));

      beforeEach(() => {
        reorder(null, long);
      });

      it('should give each Move to only its own place, until it is used', () => {
        expect(
          within(screen.getByRole('combobox', { name: 'Move Title 50 to' })).getAllByRole('option'),
        ).toHaveLength(1);
      });
    });

    describe('when a long list’s Move to is used', () => {
      const long = Array.from({ length: 101 }, (_, index) => anItem(index + 1));

      beforeEach(async () => {
        reorder(null, long);
        await user.click(screen.getByRole('combobox', { name: 'Move Title 50 to' }));
        await user.selectOptions(
          screen.getByRole('combobox', { name: 'Move Title 50 to' }),
          '#101',
        );
      });

      it('should offer every place, and move it there', () => {
        expect(
          within(screen.getByRole('combobox', { name: 'Move Title 50 to' })).getAllByRole('option'),
        ).toHaveLength(101);
        expect(onMove).toHaveBeenCalledWith(long[49], 101);
      });
    });

    describe('when a move is saving', () => {
      beforeEach(async () => {
        reorder('t1');
        await user.click(screen.getByRole('button', { name: 'Move Title 3 up' }));
      });

      it('should make the others wait', () => {
        expect(onMove).not.toHaveBeenCalled();
      });
    });
  });

  describe('ListItems, notes', () => {
    describe('when a note is written from the menu', () => {
      beforeEach(async () => {
        show(false);
        await user.click(screen.getByRole('button', { name: 'More for Title 2' }));
        await user.click(screen.getByRole('button', { name: 'Add a note' }));
        await user.type(
          screen.getByRole('textbox', { name: 'Note for Title 2' }),
          ' Watch it twice. ',
        );
        await user.click(screen.getByRole('button', { name: 'Save' }));
      });

      it('should save it trimmed, and close the editor', () => {
        expect(onSaveNote).toHaveBeenCalledWith(items[1], 'Watch it twice.');
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
      });
    });

    describe('when a note is edited', () => {
      beforeEach(async () => {
        show(false);
        await user.click(screen.getByRole('button', { name: 'More for Title 1' }));
        await user.click(screen.getByRole('button', { name: 'Edit note' }));
      });

      it('should start from the note, saying it is shown with the list', () => {
        expect(screen.getByRole('textbox', { name: 'Note for Title 1' })).toHaveValue(
          'The best of the year.',
        );
        expect(
          screen.getByRole('textbox', { name: 'Note for Title 1' }),
        ).toHaveAccessibleDescription('Shown with the list.');
        expect(screen.getByRole('textbox', { name: 'Note for Title 1' })).toHaveFocus();
      });
    });

    describe('when a note can’t be saved', () => {
      beforeEach(async () => {
        onSaveNote.mockResolvedValue(false);
        show(false);
        await user.click(screen.getByRole('button', { name: 'More for Title 2' }));
        await user.click(screen.getByRole('button', { name: 'Add a note' }));
        await user.type(screen.getByRole('textbox', { name: 'Note for Title 2' }), 'Twice.');
        await user.click(screen.getByRole('button', { name: 'Save' }));
      });

      it('should keep the editor, saying so', () => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'The note couldn’t be saved. Try again.',
        );
        expect(screen.getByRole('textbox', { name: 'Note for Title 2' })).toHaveValue('Twice.');
      });
    });

    describe('when writing a note is left with Escape', () => {
      beforeEach(async () => {
        show(false);
        await user.click(screen.getByRole('button', { name: 'More for Title 1' }));
        await user.click(screen.getByRole('button', { name: 'Edit note' }));
        await user.type(screen.getByRole('textbox', { name: 'Note for Title 1' }), ' More.');
        await user.keyboard('{Escape}');
      });

      it('should leave the note as it was', () => {
        expect(onSaveNote).not.toHaveBeenCalled();
        expect(screen.getByText('The best of the year.')).toBeInTheDocument();
      });
    });
  });

  describe('ListNotice', () => {
    let onUndo: ReturnType<typeof vi.fn<() => void>>;

    beforeEach(() => {
      onUndo = vi.fn<() => void>();
    });

    describe('when a title was just removed', () => {
      beforeEach(async () => {
        render(
          <ListNotice
            notice={{ kind: 'marked', label: 'Title 2', undoing: false }}
            onUndo={onUndo}
          />,
        );
        await user.click(screen.getByRole('button', { name: 'Undo' }));
      });

      it('should say so, with Undo in focus', () => {
        expect(screen.getByRole('status')).toHaveTextContent('Removed Title 2.');
        expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus();
        expect(onUndo).toHaveBeenCalledOnce();
      });
    });

    describe('when removing failed', () => {
      beforeEach(() => {
        render(<ListNotice notice={{ kind: 'failed' }} onUndo={onUndo} />);
      });

      it('should say so, without Undo', () => {
        expect(screen.getByRole('status')).toHaveTextContent('It couldn’t be removed. Try again.');
        expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
      });
    });
  });
});
