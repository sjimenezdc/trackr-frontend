import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { List, SharedList } from '../../api/types';
import { ListHero, SharedListHero } from './ListHero';

describe('ListHero', () => {
  const list: List = {
    id: 'l1',
    name: 'Best of 2025',
    description: 'The ones I keep telling people about.',
    ranked: true,
    visibility: 'link',
    shareToken: 'q3Vb0nW1x9yTz8LmRk2PfA',
    itemCount: 3,
    covers: [],
    coverTitleId: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: new Date(2026, 11, 16, 12, 0).toISOString(),
    items: [],
  };

  describe('ListHero', () => {
    describe('when it shows a ranked list shared by link', () => {
      beforeEach(() => {
        render(
          <MemoryRouter>
            <ListHero list={list} itemCount={2} now={new Date(2026, 11, 19, 10, 0)} />
          </MemoryRouter>,
        );
      });

      it('should name it, say when it changed, who can see it, how many titles, and offer Edit', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Best of 2025' })).toBeInTheDocument();
        expect(screen.getByText('The ones I keep telling people about.')).toBeInTheDocument();
        expect(screen.getByText('You · changed 3 days ago')).toBeInTheDocument();
        expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
          'Link',
          'Ranked',
          '2 titles',
        ]);
        expect(screen.getByRole('link', { name: 'Edit list' })).toHaveAttribute(
          'href',
          '/lists/l1/edit',
        );
        expect(document.title).toBe('Best of 2025 · Trackr');
      });
    });
    describe('when the device has a share sheet', () => {
      let share: ReturnType<typeof vi.fn<(data: ShareData) => Promise<void>>>;

      beforeEach(async () => {
        share = vi.fn<(data: ShareData) => Promise<void>>(async () => {});
        vi.stubGlobal('navigator', { ...navigator, share });
        render(
          <MemoryRouter>
            <ListHero list={list} itemCount={2} />
          </MemoryRouter>,
        );
        await userEvent.setup().click(screen.getByRole('button', { name: 'Share' }));
      });

      afterEach(() => {
        vi.unstubAllGlobals();
      });

      it('should share its link there, named as the list', () => {
        expect(share).toHaveBeenCalledWith({
          title: 'Best of 2025',
          url: `${window.location.origin}/l/q3Vb0nW1x9yTz8LmRk2PfA`,
        });
      });
    });

    describe('when the device has no share sheet', () => {
      let writeText: ReturnType<typeof vi.fn<(text: string) => Promise<void>>>;

      beforeEach(async () => {
        const user = userEvent.setup();
        writeText = vi.fn<(text: string) => Promise<void>>(async () => {});
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
        render(
          <MemoryRouter>
            <ListHero list={list} itemCount={2} />
          </MemoryRouter>,
        );
        await user.click(screen.getByRole('button', { name: 'Copy link' }));
      });

      it('should copy its link, and say so', () => {
        expect(writeText).toHaveBeenCalledWith(
          `${window.location.origin}/l/q3Vb0nW1x9yTz8LmRk2PfA`,
        );
        expect(screen.getByRole('status')).toHaveTextContent('Link copied.');
      });
    });

    describe('when only its owner can see it', () => {
      beforeEach(() => {
        render(
          <MemoryRouter>
            <ListHero list={{ ...list, visibility: 'private', shareToken: null }} itemCount={2} />
          </MemoryRouter>,
        );
      });

      it('should offer no link to share', () => {
        expect(screen.queryByRole('button', { name: /^(Share|Copy link)$/ })).toBeNull();
      });
    });
  });

  describe('SharedListHero', () => {
    const shared: SharedList = {
      name: 'Best of 2025',
      description: null,
      ranked: false,
      itemCount: 3,
      covers: [],
      updatedAt: new Date(2026, 11, 16, 12, 0).toISOString(),
      owner: { firstName: 'Ana' },
      items: [],
    };

    describe('when it shows a list read by its link', () => {
      beforeEach(() => {
        render(<SharedListHero list={shared} now={new Date(2026, 11, 19, 10, 0)} />);
      });

      it('should say whose it is by first name, and offer nothing to change', () => {
        expect(screen.getByText('By Ana · changed 3 days ago')).toBeInTheDocument();
        expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
          '3 titles',
        ]);
        expect(screen.queryByRole('link')).toBeNull();
        expect(screen.queryByRole('button')).toBeNull();
      });
    });

    describe('when its owner has no name', () => {
      beforeEach(() => {
        render(
          <SharedListHero
            list={{ ...shared, owner: { firstName: null } }}
            now={new Date(2026, 11, 19, 10, 0)}
          />,
        );
      });

      it('should say a Trackr user made it', () => {
        expect(screen.getByText('By A Trackr user · changed 3 days ago')).toBeInTheDocument();
      });
    });
  });
});
