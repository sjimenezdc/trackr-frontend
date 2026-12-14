import { render, screen, within } from '@testing-library/react';
import { en } from '../../lib/words/index';
import { feedMock } from './feed.mock';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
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

    describe.each(feedMock(en).map((item) => [item.person, item] as const))(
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

  describe('render in Spanish', () => {
    beforeEach(() => {
      render(
        <WordsContext value={es}>
          <FeedPreview />
        </WordsContext>,
      );
    });

    describe('when shown', () => {
      it('should be in Spanish, with the invented activity too', () => {
        const feed = within(screen.getByRole('region', { name: 'Novedades' }));

        expect(feed.getByText('Vista previa')).toBeVisible();
        expect(feed.getByRole('group', { name: 'Actividad de ejemplo' })).toBeInTheDocument();
        expect(feed.getByText('ayer')).toBeVisible();
        expect(feed.getByRole('heading', { name: 'Jonas' }).closest('article')).toHaveTextContent(
          'empezó a ver Severance · T2 E1',
        );
      });
    });
  });
});
