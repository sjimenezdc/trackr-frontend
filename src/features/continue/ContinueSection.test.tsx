import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { ContinueItem } from './ContinueCard';
import { ContinueSection } from './ContinueSection';

describe('ContinueSection', () => {
  const book: ContinueItem = {
    titleId: 'book-1',
    name: 'Project Hail Mary',
    coverUrl: null,
    kind: 'Book',
    activity: 'reading',
    position: 'Page 245 of 476',
    percent: 51,
  };
  const series: ContinueItem = {
    titleId: 'series-1',
    name: 'Severance',
    coverUrl: 'https://image.tmdb.org/t/p/w500/severance.jpg',
    kind: 'Series',
    activity: 'watching',
    position: 'S2 · E8',
    percent: 80,
  };
  const show = (items: ContinueItem[]) =>
    render(
      <MemoryRouter>
        <ContinueSection items={items} />
      </MemoryRouter>,
    );
  const section = () => within(screen.getByRole('region', { name: 'Continue' }));

  describe('render', () => {
    describe('when there is nothing to continue', () => {
      beforeEach(() => {
        show([]);
      });

      it('should say so', () => {
        expect(section().getByText(/Nothing to continue yet/)).toBeVisible();
      });

      it('should have no links or cards', () => {
        expect(section().queryByRole('link')).not.toBeInTheDocument();
        expect(section().queryByRole('article')).not.toBeInTheDocument();
      });
    });

    describe('when there are items', () => {
      beforeEach(() => {
        show([book, series]);
      });

      it('should list them in order', () => {
        const items = section().getAllByRole('listitem');

        expect(items.map((item) => within(item).getByRole('heading').textContent)).toEqual([
          'Project Hail Mary',
          'Severance',
        ]);
      });

      it('should offer to see all', () => {
        expect(section().getByRole('link', { name: /^See all/ })).toHaveAttribute(
          'href',
          '/library',
        );
      });

      it('should not say that there is nothing', () => {
        expect(section().queryByText(/Nothing to continue/)).not.toBeInTheDocument();
      });
    });
  });

  describe.each([
    ['book', book],
    ['series', series],
  ])('card of a %s', (_kind, item) => {
    describe('when shown', () => {
      beforeEach(() => {
        show([item]);
      });

      it('should say what it is and where they are', () => {
        const card = within(section().getByRole('article'));

        expect(card.getByText(item.kind)).toBeVisible();
        expect(card.getByText(item.position)).toBeVisible();
      });

      it('should have one link, to its page', () => {
        const links = within(section().getByRole('article')).getAllByRole('link');

        expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
          [item.name, `/title/${item.titleId}`],
        ]);
      });

      it('should show the progress, with a name', () => {
        const bar = section().getByRole('progressbar', { name: `Progress of ${item.name}` });

        expect(bar).toHaveAttribute('value', String(item.percent));
        expect(bar).toHaveAttribute('max', '100');
        expect(bar).toHaveAttribute('data-activity', item.activity);
      });
    });
  });
});
