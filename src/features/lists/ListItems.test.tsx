import { render, screen } from '@testing-library/react';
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
        />
      </MemoryRouter>,
    );
  }

  beforeEach(() => {
    user = userEvent.setup();
    onRemove = vi.fn<(item: ListItem) => void>();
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
