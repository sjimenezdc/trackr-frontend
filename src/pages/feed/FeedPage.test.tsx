import { render, screen } from '@testing-library/react';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { FeedPage } from './FeedPage';

describe('FeedPage', () => {
  describe('FeedPage', () => {
    describe('when shown', () => {
      beforeEach(() => {
        render(<FeedPage />);
      });

      it('should say there is nothing yet', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Feed' })).toBeVisible();
        expect(screen.getByText(/^Nothing here yet. What your friends/)).toBeVisible();
      });
    });

    describe('when the website is in Spanish', () => {
      beforeEach(() => {
        render(
          <WordsContext value={es}>
            <FeedPage />
          </WordsContext>,
        );
      });

      it('should say it in Spanish', () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Novedades' })).toBeVisible();
        expect(screen.getByText(/^Aún no hay nada aquí. Lo que lean/)).toBeVisible();
      });
    });
  });
});
