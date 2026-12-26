import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { List } from '../../api/types';
import { ListHero } from './ListHero';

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
  });
});
