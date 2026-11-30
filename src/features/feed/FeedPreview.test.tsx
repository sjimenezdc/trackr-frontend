import { render, screen, within } from '@testing-library/react';
import { FEED_MOCK } from './feed.mock';
import { FeedPreview } from './FeedPreview';

describe('FeedPreview', () => {
  const section = () => within(screen.getByRole('region', { name: 'Feed' }));

  describe('render', () => {
    describe('when shown', () => {
      beforeEach(() => {
        render(<FeedPreview />);
      });

      it('should be labelled as a preview', () => {
        expect(section().getByText('Preview')).toBeVisible();
        expect(section().getByText(/example of what your friends/)).toBeVisible();
      });

      it.each(['link', 'button', 'textbox', 'checkbox'])('should have no %s', (role) => {
        expect(section().queryByRole(role)).not.toBeInTheDocument();
      });

      it('should show everyone, in order', () => {
        const names = section()
          .getAllByRole('heading', { level: 3 })
          .map((heading) => heading.textContent);

        expect(names).toEqual(['Maya', 'Jonas', 'Lucía', 'Theo']);
      });

      it('should be reachable with the keyboard, to scroll it', () => {
        expect(section().getByRole('group', { name: 'Example activity' })).toHaveAttribute(
          'tabindex',
          '0',
        );
      });
    });

    describe.each(FEED_MOCK.map((item) => [item.person, item] as const))(
      'when showing %s',
      (_person, item) => {
        let card: HTMLElement;

        beforeEach(() => {
          render(<FeedPreview />);
          card = section().getByRole('heading', { name: item.person }).closest('article')!;
        });

        it('should say what they are doing, and when', () => {
          expect(card).toHaveTextContent(`${item.activity} ${item.title} · ${item.detail}`);
          expect(within(card).getByText(item.when)).toBeVisible();
        });
      },
    );
  });
});
